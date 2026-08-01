import { TaskHandler, TaskContext, TaskResponse } from '../index';
import { localRunnerService } from '../../services/local-runner.service';
import path from 'path';
import fs from 'fs';

export interface HuggingFaceInferencePayload {
    modelId: string;
    inputs: any;
    parameters?: any;
    options?: any;
}

export class HuggingFaceHandler extends TaskHandler<HuggingFaceInferencePayload> {
    readonly type = 'ai.huggingface';

    private taskToRunnerMap: Record<string, string> = {
        'text-generation': 'text_gen',
        'text2text-generation': 'text_gen',
        'automatic-speech-recognition': 'whisper_runner',
        'text-to-speech': 'tts_runner',
        'text-to-image': 'image_gen',
        'feature-extraction': 'embedding_runner',
        'object-detection': 'yolo_runner',
        'image-classification': 'vision_runner'
    };

    async handle(payload: HuggingFaceInferencePayload, context: TaskContext): Promise<TaskResponse> {
        const startTime = this.startTime();

        try {
            const task = payload.options?.task || 'text-generation';
            const runner = this.taskToRunnerMap[task];

            if (!runner) {
                return {
                    success: false,
                    error: `Unsupported task type: ${task}`,
                    executionTime: this.endTime(startTime),
                };
            }

            const modelDir = path.join(process.cwd(), 'ai', 'models', payload.modelId.replace(/\//g, '--'));
            const result = await localRunnerService.runLocal({
                runner,
                modelPath: modelDir,
                input: {
                    prompt: typeof payload.inputs === 'string' ? payload.inputs : JSON.stringify(payload.inputs),
                    ...payload.parameters
                },
                timeout: 300000 // 5 minutes
            });

            if (result.success) {
                return {
                    success: true,
                    data: result.output,
                    executionTime: result.duration || this.endTime(startTime),
                };
            } else {
                return {
                    success: false,
                    error: result.error || 'Failed to run inference via localRunnerService',
                    executionTime: result.duration || this.endTime(startTime),
                };
            }

        } catch (error: any) {
            return {
                success: false,
                error: error.message || 'Hugging Face inference failed',
                executionTime: this.endTime(startTime),
            };
        }
    }
}
