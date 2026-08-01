import { TaskHandler, TaskContext, TaskResponse } from '../index';
import { config } from '../../config';
import axios from 'axios';
import { logger } from '../../utils/logger';

export interface WorkflowExplainPayload {
    nodes: Array<{ id: string; type: string; label: string; settings: any }>;
    edges: Array<{ source: string; target: string }>;
}

export class WorkflowExplainHandler extends TaskHandler<WorkflowExplainPayload> {
    readonly type = 'ai.workflow-explain';

    async handle(payload: WorkflowExplainPayload, context: TaskContext): Promise<TaskResponse> {
        const startTime = this.startTime();
        const { nodes, edges } = payload;
        const geminiApiKey = config.gemini.apiKeys[0];

        if (!geminiApiKey) {
            return { success: false, error: 'AI service not configured (Gemini API key missing)' };
        }

        try {
            const nodesDescription = nodes.map(n =>
                `- ${n.label} (${n.type}): ${JSON.stringify(n.settings || {})}`
            ).join('\n');

            const edgesDescription = edges.map(e =>
                `- ${e.source} → ${e.target}`
            ).join('\n');

            const prompt = `You are an AI workflow expert. Explain what this workflow section does:\n\nNodes:\n${nodesDescription}\n\nConnections:\n${edgesDescription}\n\nProvide a clear markdown explanation with sections: ## Workflow Overview, ## Data Flow, ## Node Details, ## Potential Issues & Improvements.`;

            const geminiUrl = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent';
            const response = await axios.post(
                geminiUrl,
                { contents: [{ parts: [{ text: prompt }] }] },
                { headers: { 'X-goog-api-key': geminiApiKey }, timeout: 30000 }
            );

            const explanation = response.data.candidates?.[0]?.content?.parts?.[0]?.text || 'Unable to generate explanation.';

            return {
                success: true,
                data: { explanation },
                executionTime: this.endTime(startTime),
            };
        } catch (error: any) {
            logger.error('[WorkflowExplainHandler] Error:', error);
            return { success: false, error: error.message || 'AI explanation failed', executionTime: this.endTime(startTime) };
        }
    }
}
