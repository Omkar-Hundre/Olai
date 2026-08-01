import { TaskHandler, TaskContext, TaskResponse } from '../index';
import axios from 'axios';
import fs from 'fs';
import path from 'path';
import { resolveAndCopyFiles } from '../../utils/fileResolver';

export class VideoGenerationHandler extends TaskHandler {
  readonly type = 'ai.video-generation';

  async handle(payload: any, context: TaskContext): Promise<TaskResponse<any>> {
    const startTime = this.startTime();
    const model = 'gemini'; // Force gemini for video gen

    try {
      const promptText = payload.text || payload.settings?.prompt || '';
      const files = payload.files || [];

      // Resolve file paths using shared utility
      const referenceDir = path.join(process.cwd(), 'temp', 'reference_images');
      const filePaths = resolveAndCopyFiles(files, referenceDir, '[VideoGeneration]');


      // Default prompt logic and compulsory append
      let finalPrompt = promptText.trim();

      // Part 1 & 2: Default prompts when no user prompt is provided
      if (!finalPrompt) {
        finalPrompt = filePaths.length > 0
          ? "Genrate a video with the provided reference image and don't hallucinate here and there"
          : "Generate a video at any cost and no text or any other information is required";
      }

      // Part 3: Compulsory appended prompt
      const compulsoryAppend = " Generate video only and nothing else and nothing else is expected or required.";
      finalPrompt = finalPrompt.trim() + compulsoryAppend;

      console.log(`[VideoGeneration] Final prompt: "${finalPrompt}"`);

      // Call automation engine
      const response = await axios.post('http://localhost:6547/v1/execute', {
        automation: model,
        action: 'chat_create_video',
        payload: {
          prompt: finalPrompt,
          filePaths: filePaths.length > 0 ? filePaths : undefined,
        },
      }, {
        headers: { 'Content-Type': 'application/json' },
        timeout: 600000, // 10 minutes for video
      });

      const result = response.data?.data || response.data;

      // Process and sanitize videos
      const finalVideos: any[] = [];
      const apiBaseUrl = process.env.VITE_API_URL || process.env.API_URL || 'http://localhost:9000';

      // The automation engine might return videos in result.images if generic or result.videos
      const rawVideos = result?.videos || result?.images || [];

      if (rawVideos && Array.isArray(rawVideos)) {
        const downloadDir = path.join(process.cwd(), 'temp', 'generated_videos');
        fs.mkdirSync(downloadDir, { recursive: true });

        for (let i = 0; i < rawVideos.length; i++) {
          const vidUrl = rawVideos[i];

          // 1. Handle local file paths
          if (vidUrl.startsWith('/') || vidUrl.includes(':') || vidUrl.includes('\\')) {
            const lowerPath = vidUrl.toLowerCase();
            const tempIdx = lowerPath.indexOf('\\temp\\') !== -1 ? lowerPath.indexOf('\\temp\\') : lowerPath.indexOf('/temp/');

            if (tempIdx !== -1) {
              const relativePath = vidUrl.substring(tempIdx + 6).replace(/\\/g, '/');
              const staticUrl = `${apiBaseUrl}/api/static/${relativePath}`;
              finalVideos.push({ url: staticUrl, path: vidUrl });
              continue;
            }

            if (fs.existsSync(vidUrl)) {
              const ext = path.extname(vidUrl) || '.mp4';
              const filename = `${model}_video_${Date.now()}_${i}${ext}`;
              const targetPath = path.join(downloadDir, filename);
              fs.copyFileSync(vidUrl, targetPath);
              const staticUrl = `${apiBaseUrl}/api/static/generated_videos/${filename}`;
              finalVideos.push({ url: staticUrl, path: targetPath });
              continue;
            }
          }

          // 2. Handle remote URLs
          try {
            const vidResponse = await axios.get(vidUrl, {
              responseType: 'arraybuffer',
              timeout: 60000,
            });
            const ext = vidUrl.includes('.webm') ? '.webm' : '.mp4';
            const filename = `${model}_video_${Date.now()}_${i}${ext}`;
            const filePath = path.join(downloadDir, filename);
            fs.writeFileSync(filePath, vidResponse.data);
            const staticUrl = `${apiBaseUrl}/api/static/generated_videos/${filename}`;
            finalVideos.push({ url: staticUrl, path: filePath });
          } catch (dlErr: any) {
            console.warn(`[VideoGeneration] Failed to download remote video ${i}: ${dlErr.message}`);
          }
        }
      }

      return {
        success: true,
        data: {
          text: result?.text || '',
          videos: finalVideos,
          model,
        },
        executionTime: this.endTime(startTime),
      };
    } catch (error: any) {
      const apiError = error.response?.data?.error || error.message || 'Unknown API error';
      return { success: false, error: apiError, executionTime: this.endTime(startTime) };
    }
  }
}
