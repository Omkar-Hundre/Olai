import { TaskHandler, TaskContext, TaskResponse } from '../index';
import { config } from '../../config';
import axios from 'axios';
import { logger } from '../../utils/logger';

export interface WorkflowOptimizePayload {
    nodes: Array<{ id: string; type: string; label: string; settings: any }>;
    edges: Array<{ source: string; target: string }>;
}

export class WorkflowOptimizeHandler extends TaskHandler<WorkflowOptimizePayload> {
    readonly type = 'ai.workflow-optimize';

    async handle(payload: WorkflowOptimizePayload, context: TaskContext): Promise<TaskResponse> {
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

            const prompt = `You are an AI workflow optimization expert. Analyze and optimize this workflow:\n\nNodes:\n${nodesDescription}\n\nConnections:\n${edgesDescription}\n\nReturn ONLY valid JSON: { "optimizations": [{ "nodeId": "id", "settings": {}, "reason": "" }], "message": "" }`;

            const geminiUrl = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent';
            const response = await axios.post(
                geminiUrl,
                { contents: [{ parts: [{ text: prompt }] }] },
                { headers: { 'X-goog-api-key': geminiApiKey }, timeout: 30000 }
            );

            const responseText = response.data.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
            const jsonMatch = responseText.match(/```(?:json)?\s*(\{[\s\S]*\})\s*```/) || responseText.match(/(\{[\s\S]*\})/);
            const optimizationData = JSON.parse(jsonMatch ? jsonMatch[1] : responseText);

            return {
                success: true,
                data: optimizationData,
                executionTime: this.endTime(startTime),
            };
        } catch (error: any) {
            logger.error('[WorkflowOptimizeHandler] Error:', error);
            return { success: false, error: error.message || 'AI optimization failed', executionTime: this.endTime(startTime) };
        }
    }
}
