import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { taskDispatcher } from '../tasks';
import { logger } from '../utils/logger';
import { config } from '../config';
import { NodeFactoryService } from '../services/node-factory.service';
import axios from 'axios';
import archiver from 'archiver';
import fs from 'fs';
import path from 'path';

const AUTOMATION_SERVICE_URL = 'http://localhost:6547';

export async function workflowRoutes(fastify: FastifyInstance) {
  
  /**
   * POST /api/workflow/autonomous-generate
   * 1. Detect missing capabilities
   * 2. Auto-generate nodes if needed
   * 3. Build final workflow
   */
  fastify.post('/autonomous-generate', async (request: FastifyRequest<{ Body: { prompt: string; existingNodes: any[] } }>, reply: FastifyReply) => {
    const { prompt, existingNodes } = request.body;
    const newNodesCreated: any[] = [];

    try {
        // Build Detection Prompt
        const detectionPrompt = `You are a system architect for OLAI.
A user wants this workflow: "${prompt}"

Current available nodes:
${JSON.stringify(existingNodes.map(n => ({ id: n.id, name: n.label })), null, 2)}

If the prompt requires a tool that doesn't exist (e.g., "Search Arxiv", "Get NSE price"), list them in 'missingNodes'.
If all nodes exist, return an empty array for 'missingNodes'.

Return ONLY JSON:
{
  "missingNodes": [
     { "requirement": "Search Arxiv for papers", "reason": "No Arxiv node exists" }
  ]
}`;

        // Step 1: Detect missing nodes/capabilities (with retry)
        let missingNodes: any[] = [];
        let detectionSuccess = false;
        
        for (let attempt = 0; attempt < 2; attempt++) {
            logger.info(`[WorkflowAutonomous] Detection Attempt ${attempt + 1}...`);
            await axios.post(`${AUTOMATION_SERVICE_URL}/v1/execute`, {
                automation: 'chatgpt',
                action: 'new_chat',
                payload: {}
            });

            const detectionResp = await axios.post(`${AUTOMATION_SERVICE_URL}/v1/execute`, {
                automation: 'chatgpt',
                action: 'chat',
                payload: { prompt: detectionPrompt },
            }, { timeout: 180000 });

            const detectionData = detectionResp.data?.data?.text || detectionResp.data?.data || '{}';
            const jsonMatch = typeof detectionData === 'string' ? detectionData.match(/\{[\s\S]*\}/) : null;
            
            if (jsonMatch) {
                try {
                    const parsed = JSON.parse(jsonMatch[0]);
                    missingNodes = parsed.missingNodes || [];
                    detectionSuccess = true;
                    break;
                } catch (e) {
                    logger.warn(`[WorkflowAutonomous] Detection JSON parse failed on attempt ${attempt + 1}`);
                }
            }
        }

        if (!detectionSuccess) {
            throw new Error('AI failed to provide a valid node detection response after 2 attempts.');
        }

        // Step 2: Generate missing nodes autonomously
        for (const missing of missingNodes) {
            logger.info(`[WorkflowAutonomous] Auto-generating missing node for: ${missing.requirement}`);
            try {
                // Ensure fresh chat for node generation too
                await axios.post(`${AUTOMATION_SERVICE_URL}/v1/execute`, {
                    automation: 'chatgpt',
                    action: 'new_chat',
                    payload: {}
                });

                const nodeConfig = await NodeFactoryService.generateConfigWithAI(missing.requirement);
                const nodeDef = await NodeFactoryService.createNode(nodeConfig);
                newNodesCreated.push(nodeDef);
            } catch (err) {
                logger.warn(`[WorkflowAutonomous] Failed to auto-generate: ${missing.requirement}`);
            }
        }

        // Step 3: Generate the actual workflow (now with new nodes available)
        const updatedRegistry = [...existingNodes, ...newNodesCreated];
        
        // Build node definitions for the AI
        const nodeDefinitions = updatedRegistry.map(node => ({
            taskId: node.id,
            standardLabel: node.label,
            description: node.description,
            actionFieldMap: node.actionFieldMap,
            settingsSchema: (node.settingsSchema || []).map((field: any) => ({
                key: field.key,
                label: field.label,
                type: field.type,
                options: field.options
            }))
        }));

        // Build Synthesis Prompt
        const finalPrompt = `You are an expert system architect for OLAI. 
Your task is to take a natural language user prompt and generate an EXTREMELY ACCURATE node-based workflow JSON.

### CRITICAL RULES:
1. **NO HALLUCINATION**: Use EXACT 'taskId' and 'standardLabel' from the AVAILABLE NODES list.
2. **CONSISTENT IDs**: Use descriptive IDs (e.g., 'search_step', 'summary_step'). 
3. **MAPPING**: Ensure all {{id.data}} references use the EXACT 'id' you defined for that node.
4. **POSITIONING**: Layout nodes from left to right. Increment X by 400px per step.

### AVAILABLE NODES:
${JSON.stringify(nodeDefinitions, null, 2)}

### OUTPUT FORMAT:
Return ONLY the JSON:
{
  "workflow": {
    "nodes": [
      {
        "id": "unique_id",
        "task": "taskId",
        "label": "standardLabel",
        "settings": { "action": "...", "key": "value" },
        "position": { "x": 0, "y": 200 }
      }
    ],
    "edges": [
      { "source": "id1", "target": "id2" }
    ]
  }
}

User Prompt: "${prompt}"`;
        
        // Final Synthesis (with retry)
        let workflow: any = null;
        for (let attempt = 0; attempt < 2; attempt++) {
            logger.info(`[WorkflowAutonomous] Synthesis Attempt ${attempt + 1}...`);
            await axios.post(`${AUTOMATION_SERVICE_URL}/v1/execute`, {
                automation: 'chatgpt',
                action: 'new_chat',
                payload: {}
            });

            const finalResp = await axios.post(`${AUTOMATION_SERVICE_URL}/v1/execute`, {
                automation: 'chatgpt',
                action: 'chat',
                payload: { prompt: finalPrompt },
            }, { timeout: 180000 });

            const finalData = finalResp.data?.data?.text || finalResp.data?.data || '{}';
            const finalMatch = typeof finalData === 'string' ? finalData.match(/\{[\s\S]*\}/) : null;
            
            if (finalMatch) {
                try {
                    const parsed = JSON.parse(finalMatch[0]);
                    if (parsed.workflow) {
                        workflow = parsed.workflow;
                        break;
                    }
                } catch (e) {
                    logger.warn(`[WorkflowAutonomous] Synthesis JSON parse failed on attempt ${attempt + 1}`);
                }
            }
        }

        if (!workflow) {
            throw new Error('AI failed to synthesize a valid workflow JSON after 2 attempts.');
        }

        return reply.send({
            success: true,
            workflow,
            newNodes: newNodesCreated,
            message: newNodesCreated.length > 0 
                ? `Created ${newNodesCreated.length} new node(s) and synthesized workflow.`
                : 'Synthesized workflow using existing nodes.'
        });

    } catch (error: any) {
        logger.error(`[WorkflowAutonomous] Error: ${error.message}`);
        return reply.status(500).send({ success: false, error: error.message });
    }
  });

  /**
   * Test endpoint to check Gemini API key configuration
   */
  fastify.get('/test-config', async (request: FastifyRequest, reply: FastifyReply) => {
    const geminiApiKey = config.gemini.apiKeys[0];
    return reply.send({
      success: true,
      hasApiKey: !!geminiApiKey,
      keyPreview: geminiApiKey ? `${geminiApiKey.substring(0, 10)}...` : 'Not set',
      allKeysCount: config.gemini.apiKeys.length,
    });
  });

  /**
   * Explain workflow section
   */
  fastify.post('/explain', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const result = await taskDispatcher.dispatch('ai.workflow-explain', request.body as any, {
        userId: (request as any).user?.id || 'system',
        requestId: (request as any).id || 'req',
        request,
      });

      if (!result.success) return reply.status(500).send(result);
      return reply.send(result.data);
    } catch (error: any) {
      return reply.status(500).send({ success: false, error: error.message });
    }
  });

  /**
   * Optimize workflow section
   */
  fastify.post('/optimize', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const result = await taskDispatcher.dispatch('ai.workflow-optimize', request.body as any, {
        userId: (request as any).user?.id || 'system',
        requestId: (request as any).id || 'req',
        request,
      });

      if (!result.success) return reply.status(500).send(result);
      return reply.send(result.data);
    } catch (error: any) {
      return reply.status(500).send({ success: false, error: error.message });
    }
  });

  /**
   * Save playground state to disk
   */
  fastify.post('/save', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const state = request.body as any;
      const fs = require('fs');
      const path = require('path');

      const saveDir = path.join(process.cwd(), '.storage');
      if (!fs.existsSync(saveDir)) {
        fs.mkdirSync(saveDir, { recursive: true });
      }

      const filePath = path.join(saveDir, 'playground_state.json');
      fs.writeFileSync(filePath, JSON.stringify(state, null, 2));

      return reply.send({ success: true, message: 'State saved to disk' });
    } catch (error: any) {
      logger.error(`[Workflow] Save Error: ${error.message}`);
      return reply.status(500).send({ success: false, error: error.message });
    }
  });

  /**
   * Load playground state from disk
   */
  fastify.get('/load', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const fs = require('fs');
      const path = require('path');

      const filePath = path.join(process.cwd(), '.storage', 'playground_state.json');
      if (fs.existsSync(filePath)) {
        const data = fs.readFileSync(filePath, 'utf-8');
        return reply.send({ success: true, data: JSON.parse(data) });
      } else {
        return reply.send({ success: true, data: null, message: 'No saved state found' });
      }
    } catch (error: any) {
      logger.error(`[Workflow] Load Error: ${error.message}`);
      return reply.status(500).send({ success: false, error: error.message });
    }
  });

  /**
   * POST /api/workflow/download
   * Package the current workflow as a standalone zipped project
   */
  fastify.post('/download', async (request: FastifyRequest<{ Body: { nodes: any[]; edges: any[]; workflowName?: string } }>, reply: FastifyReply) => {
    const { nodes, edges, workflowName } = request.body;

    if (!nodes || !Array.isArray(nodes) || nodes.length === 0) {
      return reply.status(400).send({ success: false, error: 'No workflow nodes provided.' });
    }

    const projName = (workflowName || 'olai-workflow').replace(/[^a-z0-9_-]/gi, '-').toLowerCase();

    try {
      // ── 1. Build workflow.json ─────────────────────────────────────────
      const workflowJson = { nodes, edges, exportedAt: new Date().toISOString(), version: '1.0.0' };

      // ── 2. Identify unique tasks and their files ───────────────────────
      const uniqueTasks = [...new Set(nodes.map((n: any) => n.data?.task).filter(Boolean))];
      const handlerDir = path.join(process.cwd(), 'src', 'tasks');
      const automationDir = path.join(process.cwd(), 'LLM_NOAPI_Automation', 'src', 'automations');
      const dynamicNodesPath = path.join(process.cwd(), 'data', 'dynamic-nodes.json');

      // Collect handler files & automation plugins
      const filesToInclude: { zipPath: string; realPath: string }[] = [];

      for (const task of uniqueTasks) {
        // Try to find handler .ts or .js files
        const parts = task.split('.');
        const category = parts[0]; // e.g. "tools", "ai", "triggers"
        const name = parts.slice(1).join('.'); // e.g. "weather", "gemini"

        // Check common handler locations
        const possibleHandlers = [
          path.join(handlerDir, category, `${name}.handler.ts`),
          path.join(handlerDir, category, `${name}.handler.js`),
        ];
        for (const hp of possibleHandlers) {
          if (fs.existsSync(hp)) {
            filesToInclude.push({ zipPath: `handlers/${category}/${path.basename(hp)}`, realPath: hp });
          }
        }

        // Check automation plugin
        const automationPluginDir = path.join(automationDir, name);
        if (fs.existsSync(automationPluginDir)) {
          const files = fs.readdirSync(automationPluginDir);
          for (const f of files) {
            const fp = path.join(automationPluginDir, f);
            if (fs.statSync(fp).isFile()) {
              filesToInclude.push({ zipPath: `automations/${name}/${f}`, realPath: fp });
            }
          }
        }
      }

      // Include dynamic nodes registry if exists
      if (fs.existsSync(dynamicNodesPath)) {
        filesToInclude.push({ zipPath: 'config/dynamic-nodes.json', realPath: dynamicNodesPath });
      }

      // ── 3. Generate runner script ──────────────────────────────────────
      const runnerScript = `#!/usr/bin/env node
/**
 * OLAI Workflow Runner
 * Auto-generated standalone runner for: ${projName}
 * Generated at: ${new Date().toISOString()}
 */

const axios = require('axios');
const fs = require('fs');
const path = require('path');

const AUTOMATION_URL = process.env.AUTOMATION_URL || 'http://localhost:6547';
const workflow = JSON.parse(fs.readFileSync(path.join(__dirname, 'workflow.json'), 'utf-8'));

// Build adjacency for topological sort
function topoSort(nodes, edges) {
  const inDeg = {};
  const adj = {};
  nodes.forEach(n => { inDeg[n.id] = 0; adj[n.id] = []; });
  edges.forEach(e => {
    if (adj[e.source]) adj[e.source].push(e.target);
    if (inDeg[e.target] !== undefined) inDeg[e.target]++;
  });
  const q = Object.keys(inDeg).filter(id => inDeg[id] === 0);
  const sorted = [];
  while (q.length) {
    const cur = q.shift();
    sorted.push(cur);
    for (const next of (adj[cur] || [])) {
      inDeg[next]--;
      if (inDeg[next] === 0) q.push(next);
    }
  }
  return sorted.map(id => nodes.find(n => n.id === id)).filter(Boolean);
}

async function run() {
  console.log('\\n🚀 Starting OLAI Workflow: ${projName}\\n');
  const sorted = topoSort(workflow.nodes, workflow.edges);
  const results = {};

  for (const node of sorted) {
    const task = node.data?.task;
    const settings = node.data?.settings || {};
    console.log(\`⚙️  Running: \${node.data?.label || task}\`);

    try {
      const resp = await axios.post(\`\${AUTOMATION_URL}/v1/execute\`, {
        automation: task.split('.').slice(1).join('.') || task,
        action: settings.action || 'default',
        payload: settings,
      }, { timeout: 120000 });

      results[node.id] = resp.data?.data || resp.data;
      console.log(\`✅ \${node.data?.label}: Done\`);
    } catch (err) {
      console.error(\`❌ \${node.data?.label}: \${err.message}\`);
      results[node.id] = { error: err.message };
    }
  }

  console.log('\\n📋 Results:\\n', JSON.stringify(results, null, 2));
}

run().catch(console.error);
`;

      // ── 4. Generate package.json ───────────────────────────────────────
      const packageJson = {
        name: projName,
        version: '1.0.0',
        description: `Standalone OLAI workflow: ${projName}`,
        main: 'run.js',
        scripts: {
          start: 'node run.js',
        },
        dependencies: {
          axios: '^1.6.0',
        },
      };

      // ── 5. Generate README via ChatGPT ─────────────────────────────────
      let readmeContent = `# ${projName}\n\nAuto-generated OLAI workflow project.\n`;

      try {
        const apiDocPath = path.join(process.cwd(), 'LLM_NOAPI_Automation', 'API.txt');
        const apiDoc = fs.existsSync(apiDocPath) ? fs.readFileSync(apiDocPath, 'utf-8') : '';

        const nodesSummary = nodes.map((n: any) => `- ${n.data?.label} (${n.data?.task}): ${JSON.stringify(n.data?.settings || {})}`).join('\n');

        const readmePrompt = `You are a technical writer. Generate a professional README.md for a standalone Node.js project.

PROJECT NAME: ${projName}

WORKFLOW NODES:
${nodesSummary}

EDGES: ${JSON.stringify(edges)}

API DOCUMENTATION (for reference):
${apiDoc.substring(0, 3000)}

The README should include:
1. Project title and short description
2. Prerequisites (Node.js, npm, the OLAI LLM_NOAPI_Automation server running)
3. Quick start (npm install, npm start)
4. Workflow diagram (text-based, showing the node pipeline)
5. Configuration (environment variables like AUTOMATION_URL)
6. File structure explanation
7. Troubleshooting tips

Return ONLY the markdown content, no code fences around it.`;

        // Reset chat to avoid context interference
        await axios.post(`${AUTOMATION_SERVICE_URL}/v1/execute`, {
          automation: 'chatgpt', action: 'new_chat', payload: {},
        }).catch(() => {});

        const readmeResp = await axios.post(`${AUTOMATION_SERVICE_URL}/v1/execute`, {
          automation: 'chatgpt',
          action: 'chat',
          payload: { prompt: readmePrompt },
        }, { timeout: 180000 });

        const readmeText = readmeResp.data?.data?.text || readmeResp.data?.data || '';
        if (readmeText && readmeText.length > 50) {
          readmeContent = readmeText;
        }
      } catch (readmeErr: any) {
        logger.warn(`[Download] README generation failed, using fallback: ${readmeErr.message}`);
        // Use a basic fallback README
        readmeContent = `# ${projName}

## Overview
This is a standalone OLAI workflow exported from the Playground.

## Prerequisites
- Node.js 18+
- npm
- The OLAI LLM_NOAPI_Automation server running at \`http://localhost:6547\`

## Quick Start
\`\`\`bash
npm install
npm start
\`\`\`

## Configuration
Set \`AUTOMATION_URL\` environment variable to point to the automation server (default: \`http://localhost:6547\`).

## Nodes
${nodes.map((n: any) => `- **${n.data?.label}** (\`${n.data?.task}\`)`).join('\n')}
`;
      }

      // ── 6. Create ZIP and stream ───────────────────────────────────────
      // reply.raw bypasses Fastify CORS plugin, so we add headers manually
      reply.raw.setHeader('Access-Control-Allow-Origin', '*');
      reply.raw.setHeader('Access-Control-Allow-Credentials', 'true');
      reply.raw.setHeader('Content-Type', 'application/zip');
      reply.raw.setHeader('Content-Disposition', `attachment; filename="${projName}.zip"`);

      const archive = archiver('zip', { zlib: { level: 9 } });
      archive.pipe(reply.raw);

      // Add generated files
      archive.append(JSON.stringify(workflowJson, null, 2), { name: `${projName}/workflow.json` });
      archive.append(runnerScript, { name: `${projName}/run.js` });
      archive.append(JSON.stringify(packageJson, null, 2), { name: `${projName}/package.json` });
      archive.append(readmeContent, { name: `${projName}/README.md` });

      // Add collected source files
      for (const file of filesToInclude) {
        archive.file(file.realPath, { name: `${projName}/${file.zipPath}` });
      }

      await archive.finalize();
      return reply;

    } catch (error: any) {
      logger.error(`[Download] Error: ${error.message}`);
      return reply.status(500).send({ success: false, error: error.message });
    }
  });
}
