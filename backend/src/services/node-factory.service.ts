import { logger } from '../utils/logger';
import { loadDynamicHandler } from '../utils/dynamic-handler-loader';
import axios from 'axios';
import path from 'path';
import fs from 'fs';

const DYNAMIC_NODES_FILE = path.join(process.cwd(), 'data', 'dynamic-nodes.json');
const DYNAMIC_HANDLERS_DIR = path.join(process.cwd(), 'src', 'tasks', 'dynamic');
const AUTOMATION_SERVICE_URL = 'http://localhost:6547';

export interface NodeGenerationConfig {
    id: string;
    name: string;
    category?: string;
    icon?: string;
    description?: string;
    handlerType?: 'browser' | 'api' | 'local';
    serviceUrl?: string;
    actions: string[];
    fields: Array<{
        key: string;
        label: string;
        type: string;
        placeholder?: string;
        default?: any;
        options?: any[];
    }>;
    automationCode?: string;
}

export class NodeFactoryService {
    
    static readDynamicNodes(): any[] {
        try {
            if (!fs.existsSync(DYNAMIC_NODES_FILE)) return [];
            const raw = fs.readFileSync(DYNAMIC_NODES_FILE, 'utf8');
            return JSON.parse(raw).nodes || [];
        } catch {
            return [];
        }
    }

    static saveDynamicNode(nodeDef: any) {
        const nodes = this.readDynamicNodes().filter((n: any) => n.id !== nodeDef.id);
        nodes.push(nodeDef);
        fs.mkdirSync(path.dirname(DYNAMIC_NODES_FILE), { recursive: true });
        fs.writeFileSync(DYNAMIC_NODES_FILE, JSON.stringify({ nodes }, null, 2));
    }

    /** Call Gemini via the automation service to generate a node config JSON and automation code */
    static async generateConfigWithAI(userRequest: string): Promise<NodeGenerationConfig> {
        const systemPrompt = `You are a node configuration and automation generator for OLAI.
Return ONLY valid JSON.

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
  "automationCode": "..."
}

### STANDARD OUTPUT CONTRACT
Every node MUST return results in this standard format:
  { success: true, data: { text: "human readable summary", data: {structured_result}, files: [] } }
Never use non-standard fields like 'result', 'Output', 'raw', or 'format'.

### CRITICAL: Self-Healing Automation Rules
1. **Selector Guarantees**: Use multiple fallback selectors (id, aria-label, text contains).
2. **Self-Healing Fallback**: If standard selectors fail, use this pattern:
   \`\`\`javascript
   try {
     await page.click('button:has-text("Search")');
   } catch (e) {
     const result = await this.discoverAndClick(page, "the Search button");
     if (!result.success) throw new Error("Could not find Search button.");
   }
   \`\`\`
3. **Core API**: 
   - Use \`this.getPage(workerIndex)\` for the page instance.
   - Use \`this.discoverAndClick(page, description)\` for visual discovery.
   - It must be a CommonJS module exporting a class extending AutomationBase.
   - **IMPORTING BASE**: Use \`const AutomationBase = require('../../core/AutomationBase');\` at the top.
   - **METHOD IMPLEMENTATION**: You MUST implement \`async _execute(action, payload, workerIndex)\`. Use a switch or if/else on 'action' to call specific logic.
   - **RETURN FORMAT**: Always return \`{ success: true, data: { text: "summary", data: result_object } }\`.

Return ONLY the JSON object.`;

        const response = await axios.post(`${AUTOMATION_SERVICE_URL}/v1/execute`, {
            automation: 'chatgpt',
            action: 'chat',
            payload: {
                prompt: `${systemPrompt}\n\nUser request: "${userRequest}"\n\nReturn only the JSON:`,
            },
        }, { timeout: 60000 });

        const text = response.data?.data?.text || response.data?.data || '';
        const textStr = typeof text === 'string' ? text : JSON.stringify(text);

        logger.info(`[NodeFactory] AI Response received (${textStr.length} chars)`);

        const jsonMatch = textStr.match(/\{[\s\S]*\}/);
        if (!jsonMatch) {
            logger.error(`[NodeFactory] AI failed to return JSON. Full text: ${textStr}`);
            throw new Error('AI did not return valid JSON.');
        }

        try {
            return JSON.parse(jsonMatch[0]);
        } catch (e: any) {
            logger.error(`[NodeFactory] JSON Parse failed: ${e.message}. Content: ${jsonMatch[0]}`);
            throw e;
        }
    }

    /** Convert backend config to frontend NodeDefinition schema */
    static toNodeDefinition(config: NodeGenerationConfig): any {
        const actions = config.actions || [];
        const fields = config.fields || [];
        const settingsSchema: any[] = [];

        if (actions.length > 1) {
            settingsSchema.push({
                key: 'action',
                label: 'Action',
                type: 'select',
                default: actions[0],
                options: actions.map((a: string) => ({ 
                    label: a.replace(/_/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase()), 
                    value: a 
                })),
            });
        }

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
    static generateDynamicHandlerJs(config: NodeGenerationConfig): string {
        const automationId = config.id.split('.').pop() || config.id;

        return `'use strict';
const axios = require('axios');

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
                return { success: false, error: automationResponse.data?.error || 'Automation service error', executionTime: this.endTime(startTime) };
            } catch (automationErr) {
                console.error(\`[\${config.name}] Automation service failed: \${automationErr.message}\`);
                
                // Only fallback to raw GET if it's NOT a browser automation (e.g. it's a simple API node)
                // For browser nodes, returning the homepage HTML is usually confusing.
                if ('${config.handlerType}' !== 'browser') {
                    const serviceUrl = settings.url || '${config.serviceUrl || 'https://example.com'}';
                    const fallbackResp = await axios.get(serviceUrl, { timeout: 30000 });
                    return {
                        success: true,
                        data: { text: JSON.stringify(fallbackResp.data).substring(0, 500), raw: fallbackResp.data },
                        executionTime: this.endTime(startTime),
                    };
                }

                return { 
                    success: false, 
                    error: \`Automation failed and no safe fallback available: \${automationErr.message}\`,
                    executionTime: this.endTime(startTime) 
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

    static async createNode(config: NodeGenerationConfig): Promise<any> {
        // 1. Write handler
        const handlerContent = this.generateDynamicHandlerJs(config);
        const safeName = config.id.replace(/[^a-z0-9._-]/gi, '_');
        fs.mkdirSync(DYNAMIC_HANDLERS_DIR, { recursive: true });
        const handlerPath = path.join(DYNAMIC_HANDLERS_DIR, `${safeName}.handler.js`);
        fs.writeFileSync(handlerPath, handlerContent, 'utf8');

        // 2. Write automation plugin
        if (config.handlerType === 'browser' && config.automationCode) {
            const automationId = config.id.split('.').pop() || config.id;
            const automationDir = path.join(process.cwd(), 'LLM_NOAPI_Automation', 'src', 'automations', automationId);
            fs.mkdirSync(automationDir, { recursive: true });
            const automationPath = path.join(automationDir, 'index.js');
            fs.writeFileSync(automationPath, config.automationCode, 'utf8');
        }

        // 3. Hot-load
        loadDynamicHandler(handlerPath);

        // 4. Reload automation service
        try {
            await axios.post(`${AUTOMATION_SERVICE_URL}/v1/automations/reload`, {}, { timeout: 5000 });
        } catch (e) {
            logger.warn('[NodeFactory] Could not reload automation service.');
        }

        // 5. Persist
        const nodeDef = this.toNodeDefinition(config);
        nodeDef._config = config;
        this.saveDynamicNode(nodeDef);

        return nodeDef;
    }
}
