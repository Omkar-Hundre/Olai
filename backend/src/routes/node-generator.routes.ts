import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { logger } from '../utils/logger';
import { loadDynamicHandler } from '../utils/dynamic-handler-loader';
import { NodeFactoryService } from '../services/node-factory.service';
import { exec } from 'child_process';
import { promisify } from 'util';
import axios from 'axios';
import path from 'path';
import fs from 'fs';

const execAsync = promisify(exec);

// Where we persist generated node definitions
const DYNAMIC_NODES_FILE = path.join(process.cwd(), 'data', 'dynamic-nodes.json');
const DYNAMIC_HANDLERS_DIR = path.join(process.cwd(), 'src', 'tasks', 'dynamic');
const FACTORY_SCRIPT = path.join(process.cwd(), '..', 'service-factory.js');
const AUTOMATION_SERVICE_URL = 'http://localhost:6547';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function readDynamicNodes(): any[] {
    try {
        if (!fs.existsSync(DYNAMIC_NODES_FILE)) return [];
        const raw = fs.readFileSync(DYNAMIC_NODES_FILE, 'utf8');
        return JSON.parse(raw).nodes || [];
    } catch {
        return [];
    }
}

function saveDynamicNode(nodeDef: any) {
    const nodes = readDynamicNodes().filter((n: any) => n.id !== nodeDef.id);
    nodes.push(nodeDef);
    fs.mkdirSync(path.dirname(DYNAMIC_NODES_FILE), { recursive: true });
    fs.writeFileSync(DYNAMIC_NODES_FILE, JSON.stringify({ nodes }, null, 2));
}

/** Call Gemini via the automation service to generate a node config JSON and automation code */
async function generateConfigWithAI(userRequest: string): Promise<any> {
    const systemPrompt = `You are a node configuration and automation generator for OLAI.
Given a user request, return ONLY valid JSON.

Schema:
{
  "id": "tools.servicename",
  "name": "Human Readable Name",
  "category": "Tools",
  "icon": "emoji",
  "description": "One-line description",
  "handlerType": "browser",
  "serviceUrl": "https://service.com",
  "actions": ["search", "get_details"],
  "fields": [
    { "key": "query", "label": "Search Query", "type": "text" }
  ],
  "automationCode": "// Playwright-based automation code here\\n// Must be a class extending AutomationBase"
}

### STANDARD OUTPUT CONTRACT
Every node MUST return results in this standard format:
  { success: true, data: { text: "human readable summary", data: {structured_result}, files: [] } }
Never use non-standard fields like 'result', 'Output', 'raw', or 'format'.

Rules for automationCode:
- It must be a CommonJS module.
- It must export a class that extends AutomationBase.
- It must implement getSupportedActions() and _execute(action, payload, workerIndex).
- Use this.getPage(workerIndex) to get the playwright Page.
- Use page.goto, page.waitForSelector, page.$$eval, etc.
- **RETURN FORMAT**: Always return { success: true, data: { text: 'summary', data: result_object } }.
- Example structure:
  const AutomationBase = require('../../core/AutomationBase');
  class MyAutomation extends AutomationBase {
    constructor() { super('servicename'); }
    getSupportedActions() { return ['search']; }
    async _execute(action, payload, workerIndex) {
      const page = await this.getPage(workerIndex);
      await page.goto('https://service.com');
      // ... logic ...
      return { success: true, data: { text: 'Result summary', data: { items: [] } } };
    }
  }
  module.exports = MyAutomation;

Return ONLY the JSON object.`;

    const response = await axios.post(`${AUTOMATION_SERVICE_URL}/v1/execute`, {
        automation: 'gemini',
        action: 'chat',
        payload: {
            prompt: `${systemPrompt}\n\nUser request: "${userRequest}"\n\nReturn only the JSON:`,
        },
    }, { timeout: 60000 });

    const text = response.data?.data?.text || response.data?.data || '';
    const textStr = typeof text === 'string' ? text : JSON.stringify(text);

    // Extract JSON from the response
    const jsonMatch = textStr.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error('AI did not return valid JSON. Response: ' + textStr.substring(0, 200));

    return JSON.parse(jsonMatch[0]);
}

/** Convert backend config to frontend NodeDefinition schema */
function toNodeDefinition(config: any): any {
    const actions = config.actions || [];
    const fields = config.fields || [];

    const settingsSchema: any[] = [];

    // Always add action selector if there are multiple actions
    if (actions.length > 1) {
        settingsSchema.push({
            key: 'action',
            label: 'Action',
            type: 'select',
            default: actions[0],
            options: actions.map((a: string) => ({ label: a.replace(/_/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase()), value: a })),
        });
    }

    // Add user-defined fields
    for (const field of fields) {
        settingsSchema.push({
            key: field.key,
            label: field.label,
            type: field.type || 'text',
            default: field.default,
            placeholder: field.placeholder,
            options: field.options,
        });
    }

    return {
        id: config.id,
        label: config.name,
        category: config.category || 'Tools',
        icon: config.icon || '⚡',
        description: config.description || '',
        inputs: [{ name: 'input', type: 'any', required: false, description: 'Incoming data from upstream nodes' }],
        outputs: [
            { name: 'text', type: 'text', description: 'Text summary of the result' },
            { name: 'files', type: 'any', description: 'Files from the result' },
            { name: 'data', type: 'json', description: 'Complete result data object' },
        ],
        settingsSchema,
        requiresInput: false,
        color: '#6366f1',
        _isDynamic: true,
    };
}

/** Generate a CommonJS .handler.js that routes to the automation service */
function generateDynamicHandlerJs(config: any): string {
    const handlerType = config.handlerType || 'browser';
    const automationId = config.id.split('.').pop() || config.id;

    return `'use strict';
const axios = require('axios');

// Dynamic handler generated by OLAI Node Generator
// Service: ${config.name}
// Generated: ${new Date().toISOString()}

class ${automationId.charAt(0).toUpperCase() + automationId.slice(1)}Handler {
    get type() { return '${config.id}'; }

    startTime() { return Date.now(); }
    endTime(st) { return Date.now() - st; }

    async handle(payload, context) {
        const startTime = this.startTime();
        try {
            const settings = payload.settings || {};
            const action = settings.action || '${(config.actions || ['execute'])[0]}';
            const inputText = payload.text || '';
            const inputData = payload.data || {};

            // Route to LLM_NOAPI_Automation service
            try {
                const automationResponse = await axios.post('http://localhost:6547/v1/execute', {
                    automation: '${automationId}',
                    action,
                    payload: { ...settings, ...inputData, text: inputText },
                }, { timeout: 60000 });

                if (automationResponse.data && automationResponse.data.success) {
                    return {
                        success: true,
                        data: automationResponse.data.data,
                        executionTime: this.endTime(startTime),
                    };
                }

                // Automation service returned failure — surface the error
                const svcError = automationResponse.data?.error || 'Automation service returned an error.';
                return { success: false, error: svcError, executionTime: this.endTime(startTime) };

            } catch (automationErr) {
                // Fallback: basic HTTP fetch to the service URL
                console.warn('[${config.name}] Automation service unavailable, using basic fetch fallback.');
                const serviceUrl = settings.url || '${config.serviceUrl || 'https://example.com'}';
                const fallbackResp = await axios.get(serviceUrl, {
                    headers: { 'User-Agent': 'OLAI-Dynamic-Node/1.0' },
                    timeout: 30000,
                });
                const isJson = typeof fallbackResp.data === 'object';
                const summary = isJson
                    ? JSON.stringify(fallbackResp.data).substring(0, 500)
                    : String(fallbackResp.data).substring(0, 500);
                return {
                    success: true,
                    data: { text: summary, raw: fallbackResp.data },
                    executionTime: this.endTime(startTime),
                };
            }
        } catch (error) {
            return {
                success: false,
                error: error.message || '${config.name} execution failed',
                executionTime: this.endTime(startTime),
            };
        }
    }
}

module.exports = ${automationId.charAt(0).toUpperCase() + automationId.slice(1)}Handler;
`;
}

// ─── Routes ──────────────────────────────────────────────────────────────────

export async function nodeGeneratorRoutes(fastify: FastifyInstance) {

    fastify.get('/nodes/dynamic', async (_req: FastifyRequest, reply: FastifyReply) => {
        const nodes = NodeFactoryService.readDynamicNodes();
        return reply.send({ success: true, nodes });
    });

    fastify.post('/nodes/generate', async (req: FastifyRequest<{ Body: { request?: string; config?: any } }>, reply: FastifyReply) => {
        const { request: userRequest, config: directConfig } = req.body;

        if (!userRequest && !directConfig) {
            return reply.status(400).send({ success: false, error: 'Provide either "request" (natural language) or "config" (JSON object).' });
        }

        try {
            let config: any;
            if (directConfig) {
                config = directConfig;
            } else {
                logger.info(`[NodeGenerator] Generating config from AI for: "${userRequest}"`);
                config = await NodeFactoryService.generateConfigWithAI(userRequest!);
            }

            if (!config.id || !config.name) {
                return reply.status(422).send({ success: false, error: 'Generated config missing required fields: id, name.' });
            }

            const nodeDef = await NodeFactoryService.createNode(config);

            return reply.send({
                success: true,
                node: nodeDef,
                handlerType: config.handlerType,
                message: `Node "${config.name}" created and registered instantly.`,
            });

        } catch (err: any) {
            logger.error('[NodeGenerator] Error during generation:', err.message);
            return reply.status(500).send({ success: false, error: err.message });
        }
    });

    /**
     * DELETE /api/nodes/dynamic/:id
     * Removes a dynamically generated node.
     */
    fastify.delete('/nodes/dynamic/:id', async (req: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
        const { id } = req.params;
        const nodes = readDynamicNodes().filter((n: any) => n.id !== id);
        fs.writeFileSync(DYNAMIC_NODES_FILE, JSON.stringify({ nodes }, null, 2));

        // Also remove the handler file if present
        const safeName = id.replace(/[^a-z0-9._-]/gi, '_');
        const handlerPath = path.join(DYNAMIC_HANDLERS_DIR, `${safeName}.handler.js`);
        if (fs.existsSync(handlerPath)) fs.unlinkSync(handlerPath);

        return reply.send({ success: true, message: `Node "${id}" removed.` });
    });
}
