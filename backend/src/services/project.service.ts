import fs from 'fs';
import path from 'path';
import axios from 'axios';
import { prisma } from '../db/client';
import { logger } from '../utils/logger';

export class ProjectService {
  private static LLM_API_URL = 'http://localhost:6547/v1/chat/completions';

  /**
   * Phase 1: Analyze prompt and generate MCQs for clarification
   */
  async analyzePrompt(prompt: string, nodeRegistry: any) {
    const finalPrompt = `
SYSTEM INSTRUCTIONS:
You are an expert OLAI Automation Architect. Analyze the user's automation request and identify missing configurations or ambiguities.

OLAI NODE REGISTRY (Available Tools):
${JSON.stringify(nodeRegistry, null, 2)}

USER REQUEST:
"${prompt}"

TASK:
Identify which nodes from the registry are needed and what configuration values are missing.
Generate 3-5 clarification questions in MCQ format to resolve doubts.
Note: Always allow a custom answer (allowCustom: true) as the 4th option for every question.

RESPONSE FORMAT (JSON ONLY):
{
  "questions": [
    {
      "id": "unique_id",
      "question": "Question text?",
      "options": ["Option 1", "Option 2", "Option 3"],
      "allowCustom": true,
      "requiredNode": "node_type_or_id"
    }
  ]
}
`.trim();

    try {
      const response = await axios.post(ProjectService.LLM_API_URL, {
        model: 'chatgpt',
        prompt: finalPrompt
      });

      logger.info(`[ProjectService] Analysis Response received. Status: ${response.status}`);

      // Robust JSON extraction
      if (!response.data.json && response.data.text) {
        try {
          let text = response.data.text.trim();
          // Remove potential markdown code blocks
          text = text.replace(/```json\s*|\s*```/gi, '');
          // Remove common AI noise prefixes like "JSON\n"
          text = text.replace(/^JSON\s*\n/i, '').trim();

          const jsonMatch = text.match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            response.data.json = JSON.parse(jsonMatch[0]);
          }
        } catch (e) {
          logger.error(`[ProjectService] Manual JSON parse failed: ${e}. Raw text starts with: ${response.data.text.substring(0, 100)}`);
        }
      }

      return response.data.json || { questions: [] };
    } catch (error: any) {
      logger.error(`[ProjectService] Analysis error: ${error.message}`);
      throw new Error('Failed to analyze prompt with AI');
    }
  }

  /**
   * Phase 2: Generate final 4-word title and workflow JSON
   */
  async generateProject(userId: string, prompt: string, answers: any, nodeRegistry: any) {
    const finalPrompt = `
SYSTEM INSTRUCTIONS:
You are an expert OLAI Automation Architect. Generate a professional OLAI project based on the user's prompt and their clarified answers.

OLAI NODE REGISTRY (Technical Specs):
${JSON.stringify(nodeRegistry, null, 2)}

USER ORIGINAL PROMPT:
"${prompt}"

USER CLARIFICATIONS:
${JSON.stringify(answers, null, 2)}

RULES:
1. The title MUST be exactly 4 words.
2. The workflow JSON MUST be fully compatible with OLAI Playground.
3. Ensure all nodes use correct types and settings as defined in the system.

RESPONSE FORMAT (JSON ONLY):
{
  "title": "4 Word Project Title",
  "description": "Short but professional description",
  "workflow": {
    "nodes": [
      { "id": "node_1", "type": "node_type", "position": { "x": 0, "y": 0 }, "data": { "settings": { "key": "value" } } }
    ],
    "edges": [
      { "id": "e1-2", "source": "node_1", "target": "node_2" }
    ]
  }
}
`.trim();

    try {
      const response = await axios.post(ProjectService.LLM_API_URL, {
        model: 'chatgpt',
        prompt: finalPrompt
      });

      logger.info(`[ProjectService] Generation Response received. Status: ${response.status}`);

      // Robust JSON extraction
      if (!response.data.json && response.data.text) {
        try {
          let text = response.data.text.trim();
          // Remove potential markdown code blocks
          text = text.replace(/```json\s*|\s*```/gi, '');
          text = text.replace(/^JSON\s*\n/i, '').trim();

          const jsonMatch = text.match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            response.data.json = JSON.parse(jsonMatch[0]);
          }
        } catch (e) {
          logger.error(`[ProjectService] Manual JSON parse failed in generation: ${e}. Raw text starts with: ${response.data.text.substring(0, 100)}`);
        }
      }

      const projectData = response.data.json;
      if (!projectData || !projectData.title) {
        throw new Error('Invalid response from AI');
      }

      // Create Project Directory
      const safeTitle = projectData.title.replace(/[^a-z0-9]/gi, '_').toLowerCase();
      const projectsDir = path.join(process.cwd(), 'projects');
      const projectDir = path.join(projectsDir, safeTitle);

      if (!fs.existsSync(projectsDir)) fs.mkdirSync(projectsDir);
      if (!fs.existsSync(projectDir)) fs.mkdirSync(projectDir);

      // Save Workflow JSON
      fs.writeFileSync(path.join(projectDir, 'workflow.json'), JSON.stringify(projectData.workflow, null, 2));

      // Create Prisma Record
      const project = await prisma.project.create({
        data: {
          name: projectData.title,
          description: projectData.description,
          userId,
          type: 'generated',
          status: 'active'
        }
      });

      // Create Workflow Record (Manual link because Prisma schema lack formal relation)
      await prisma.workflow.create({
        data: {
          name: 'Main Workflow',
          userId,
          projectId: project.id,
          config: JSON.stringify(projectData.workflow),
          type: 'custom',
          status: 'active'
        }
      });

      // Save metadata
      fs.writeFileSync(path.join(projectDir, 'metadata.json'), JSON.stringify({
        projectId: project.id,
        userId,
        createdAt: new Date().toISOString()
      }, null, 2));

      return {
        ...projectData,
        id: project.id,
        folderPath: projectDir
      };
    } catch (error: any) {
      logger.error(`[ProjectService] Generation error: ${error.message}`);
      throw new Error('Failed to generate project with AI');
    }
  }

  async getProjectDetails(projectId: string, userId: string) {
    const project = await prisma.project.findFirst({
      where: { id: projectId, userId }
    });

    if (!project) throw new Error('Project not found');

    // 1. Try DB first
    let workflowConfig = await prisma.workflow.findFirst({
      where: { projectId: project.id, userId }
    }).then(w => w?.config);

    // 2. Fallback to Filesystem
    if (!workflowConfig) {
      try {
        const safeTitle = project.name.replace(/[^a-z0-9]/gi, '_').toLowerCase();
        const filePath = path.join(process.cwd(), 'projects', safeTitle, 'workflow.json');
        if (fs.existsSync(filePath)) {
          workflowConfig = fs.readFileSync(filePath, 'utf-8');

          // Proactively sync to DB for next time
          await prisma.workflow.create({
            data: {
              name: 'Main Workflow',
              userId,
              projectId: project.id,
              config: workflowConfig,
              type: 'custom',
              status: 'active'
            }
          });
          logger.info(`[ProjectService] Proactively synced workflow to DB for project: ${project.id}`);
        }
      } catch (err) {
        logger.error(`[ProjectService] Filesystem fallback failed: ${err}`);
      }
    }

    return {
      id: project.id,
      title: project.name,
      description: project.description,
      workflow: workflowConfig ? JSON.parse(workflowConfig) : null
    };
  }

  /**
   * Phase 4: Update workflow via AI chat
   */
  async updateWorkflow(userId: string, projectId: string, prompt: string, currentWorkflow: any, nodeRegistry: any) {
    const finalPrompt = `
SYSTEM INSTRUCTIONS:
You are an expert OLAI Automation Architect. Update the provided OLAI workflow JSON according to the user's request.

OLAI NODE REGISTRY (Technical Specs):
${JSON.stringify(nodeRegistry, null, 2)}

AUTOMATION API SPECIFICATIONS (USE THESE FOR DATA SETTINGS):
- WhatsApp: 
    action: "send_message" (payload: { to: string, text: string })
    action: "send_file" (payload: { to: string, url: string, caption?: string })
    action: "get_messages" (payload: { contact: string, limit: number })
- Gmail:
    action: "send_email" (payload: { to: string, subject: string, body: string })
    action: "get_inbox" (payload: { limit: number })
    action: "read_email" (payload: { index: number })
- Google Calendar:
    action: "create_event" (payload: { title: string, startDate: string, startTime: string, endTime: string, guests: string, description: string })

CURRENT WORKFLOW JSON:
${JSON.stringify(currentWorkflow, null, 2)}

USER REQUEST:
"${prompt}"

RULES:
1. Return the COMPLETE updated workflow JSON.
2. Ensure it is fully compatible with OLAI Playground.
3. Preserve existing IDs and logic unless modification is requested.
4. When adding or updating nodes, ENSURE the "data.settings" field matches the API specifications above (e.g., node.data.settings.action and node.data.settings.payload).
5. Always return ONLY a valid JSON object.

RESPONSE FORMAT (JSON ONLY):
{
  "workflow": {
    "nodes": [...],
    "edges": [...]
  }
}
`.trim();

    try {
      const response = await axios.post(ProjectService.LLM_API_URL, {
        model: 'chatgpt',
        prompt: finalPrompt
      });

      if (!response.data.json && response.data.text) {
        try {
          let text = response.data.text.trim();
          text = text.replace(/```json\s*|\s*```/gi, '');
          text = text.replace(/^JSON\s*\n/i, '').trim();
          const jsonMatch = text.match(/\{[\s\S]*\}/);
          if (jsonMatch) response.data.json = JSON.parse(jsonMatch[0]);
        } catch (e) {
          logger.error(`[ProjectService] Manual JSON parse failed in update: ${e}`);
        }
      }

      const updatedWorkflow = response.data.json?.workflow;
      if (!updatedWorkflow) throw new Error('Failed to parse updated workflow from AI');

      // Update DB
      await prisma.workflow.updateMany({
        where: { projectId, userId },
        data: {
          config: JSON.stringify(updatedWorkflow),
          updatedAt: new Date()
        }
      });

      // Update Filesystem
      const project = await prisma.project.findUnique({ where: { id: projectId } });
      if (project) {
        const safeTitle = project.name.replace(/[^a-z0-9]/gi, '_').toLowerCase();
        const filePath = path.join(process.cwd(), 'projects', safeTitle, 'workflow.json');
        fs.writeFileSync(filePath, JSON.stringify(updatedWorkflow, null, 2));
      }

      return updatedWorkflow;
    } catch (error: any) {
      logger.error(`[ProjectService] Update error: ${error.message}`);
      throw new Error('Failed to update workflow with AI');
    }
  }
}

export const projectService = new ProjectService();
