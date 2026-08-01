import { TaskHandler, TaskContext, TaskResponse } from '../index';
import axios from 'axios';
import path from 'path';
import { resolveAndCopyFiles } from '../../utils/fileResolver';

/**
 * Gemini Handler
 *
 * Routes frontend requests to the LLM_NOAPI_Automation Gemini plugin.
 *
 * Supported actions (via settings.action):
 *   - chat                → POST /v1/execute { automation: "gemini", action: "chat" }
 *   - chat_deep_research  → POST /v1/execute { automation: "gemini", action: "chat_deep_research" }
 *   - chat_create_audio   → POST /v1/execute { automation: "gemini", action: "chat_create_audio" }
 *
 * Note: chat_create_image and chat_create_video are handled by their
 *       dedicated ImageGeneration and VideoGeneration handlers.
 */
export class GeminiHandler extends TaskHandler {
    readonly type = 'ai.gemini';

    private readonly AUTOMATION_URL = 'http://localhost:6547/v1/execute';

    /** Actions that this handler is allowed to dispatch */
    private readonly ALLOWED_ACTIONS = ['chat', 'chat_deep_research', 'chat_create_audio'];

    async handle(payload: any, context: TaskContext): Promise<TaskResponse<any>> {
        const startTime = this.startTime();

        try {
            const action = payload.settings?.action || 'chat';

            if (!this.ALLOWED_ACTIONS.includes(action)) {
                throw new Error(
                    `Unsupported Gemini action: "${action}". ` +
                    `Allowed: ${this.ALLOWED_ACTIONS.join(', ')}. ` +
                    `For image/video generation, use the dedicated nodes.`
                );
            }

            const promptText = payload.text || payload.settings?.prompt || '';
            const files = payload.files || [];

            if (!promptText && files.length === 0) {
                throw new Error('A prompt or a file must be provided.');
            }

            console.log(`[Gemini] Executing action="${action}", prompt length=${promptText.length}, files=${files.length}`);

            // Resolve file paths for chat action (multimodal)
            let filePaths: string[] = [];
            if (files.length > 0 && action === 'chat') {
                const referenceDir = path.join(process.cwd(), 'temp', 'reference_images');
                filePaths = resolveAndCopyFiles(files, referenceDir, '[Gemini]');
            }

            // Dispatch to automation engine
            const automationPayload: any = {
                automation: 'gemini',
                action,
                payload: {
                    prompt: promptText,
                    filePaths: filePaths.length > 0 ? filePaths : undefined,
                },
            };

            // Timeouts vary by action
            const timeouts: Record<string, number> = {
                chat: 120000,               // 2 min
                chat_deep_research: 600000, // 10 min (research takes time)
                chat_create_audio: 300000,  // 5 min
            };

            const response = await axios.post(this.AUTOMATION_URL, automationPayload, {
                headers: { 'Content-Type': 'application/json' },
                timeout: timeouts[action] || 120000,
            });

            const result = response.data?.data || response.data;

            console.log(`[Gemini] Action "${action}" completed. Text length=${result?.text?.length || 0}`);

            return {
                success: true,
                data: {
                    text: result?.text || '',
                    json: result?.json || null,
                    images: result?.images || [],
                    model: 'gemini',
                    action,
                },
                executionTime: this.endTime(startTime),
            };
        } catch (error: any) {
            const apiError = error.response?.data?.error || error.message || 'Unknown API error';
            console.error(`[Gemini] Error:`, apiError);
            return { success: false, error: apiError, executionTime: this.endTime(startTime) };
        }
    }
}
