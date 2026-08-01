import { TaskHandler, TaskContext, TaskResponse } from '../index';
import axios from 'axios';
import FormData from 'form-data';
import fs from 'fs';

export class ClaudeHandler extends TaskHandler {
  readonly type = 'ai.claude';

  async handle(payload: any, context: TaskContext): Promise<TaskResponse<any>> {
    const startTime = this.startTime();
    try {
      const promptText = payload.text || payload.settings?.prompt || '';
      const files = payload.files || [];

      if (!promptText && files.length === 0) {
        throw new Error("A prompt or a file must be provided.");
      }

      let response;

      if (files.length > 0) {
        const form = new FormData();
        form.append('model', 'claude');
        form.append('prompt', promptText);

        for (const file of files) {
          if (file.filePath && fs.existsSync(file.filePath)) {
            form.append('files', fs.createReadStream(file.filePath));
          } else if (file.path && fs.existsSync(file.path)) {
            // Support alternate path property from some upstream nodes
            form.append('files', fs.createReadStream(file.path));
          } else {
            console.warn(`[Claude] File missing from disk path: ${file.name}`);
          }
        }

        response = await axios.post('http://localhost:6547/v1/chat/completions', form, {
          headers: form.getHeaders(),
          timeout: 120000,
        });
      } else {
        response = await axios.post('http://localhost:6547/v1/chat/completions', {
          model: 'claude',
          prompt: promptText
        }, {
          headers: { 'Content-Type': 'application/json' },
          timeout: 120000,
        });
      }

      return {
        success: true,
        data: response.data,
        executionTime: this.endTime(startTime),
      };
    } catch (error: any) {
      const apiError = error.response?.data?.error || error.message || 'Unknown API error';
      return { success: false, error: apiError, executionTime: this.endTime(startTime) };
    }
  }
}
