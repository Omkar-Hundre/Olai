import { TaskHandler, TaskContext, TaskResponse } from '../index';
import axios from 'axios';
import FormData from 'form-data';
import fs from 'fs';
import path from 'path';
import { resolveAndCopyFiles } from '../../utils/fileResolver';

export class ImageGenerationHandler extends TaskHandler {
  readonly type = 'ai.image-generation';

  async handle(payload: any, context: TaskContext): Promise<TaskResponse<any>> {
    const startTime = this.startTime();
    try {
      const model = payload.settings?.model || 'chatgpt';
      const promptText = payload.text || payload.settings?.prompt || '';
      const files = payload.files || [];

      // Resolve file paths using shared utility
      const referenceDir = path.join(process.cwd(), 'temp', 'reference_images');
      const filePaths = resolveAndCopyFiles(files, referenceDir, '[ImageGeneration]');


      // Default prompt logic
      let finalPrompt = promptText.trim();
      if (!finalPrompt) {
        if (filePaths.length > 0) {
          finalPrompt = "Generate an image based on the reference image";
        } else {
          finalPrompt = "Generate an image";
        }
      }
      console.log(`[ImageGeneration] Final prompt: "${finalPrompt}"`);

      // Use /v1/execute with chat_create_image action
      const response = await axios.post('http://localhost:6547/v1/execute', {
        automation: model,
        action: 'chat_create_image',
        payload: {
          prompt: finalPrompt,
          filePaths: filePaths.length > 0 ? filePaths : undefined,
        },
      }, {
        headers: { 'Content-Type': 'application/json' },
        timeout: 300000,
      });

      const result = response.data?.data || response.data;

      // Process and sanitize images
      const finalImages: any[] = [];
      const apiBaseUrl = process.env.VITE_API_URL || process.env.API_URL || 'http://localhost:9000';

      if (result?.images && Array.isArray(result.images)) {
        const downloadDir = path.join(process.cwd(), 'temp', 'generated_images');
        fs.mkdirSync(downloadDir, { recursive: true });

        for (let i = 0; i < result.images.length; i++) {
          const imgUrl = result.images[i];

          // 1. Handle local file paths (captured by automation)
          if (imgUrl.startsWith('/') || imgUrl.includes(':') || imgUrl.includes('\\')) {
            const lowerPath = imgUrl.toLowerCase();
            const tempIdx = lowerPath.indexOf('\\temp\\') !== -1 ? lowerPath.indexOf('\\temp\\') : lowerPath.indexOf('/temp/');

            if (tempIdx !== -1) {
              const relativePath = imgUrl.substring(tempIdx + 6).replace(/\\/g, '/');
              const staticUrl = `${apiBaseUrl}/api/static/${relativePath}`;
              finalImages.push({ url: staticUrl, path: imgUrl });
              continue;
            }

            if (fs.existsSync(imgUrl)) {
              const ext = path.extname(imgUrl) || '.png';
              const filename = `${model}_${Date.now()}_${i}${ext}`;
              const targetPath = path.join(downloadDir, filename);
              fs.copyFileSync(imgUrl, targetPath);
              const staticUrl = `${apiBaseUrl}/api/static/generated_images/${filename}`;
              finalImages.push({ url: staticUrl, path: targetPath });
              continue;
            }
          }

          // 2. Handle remote URLs (CDNs)
          // If we already captured a local version of a Google image, skip the remote one
          if (imgUrl.includes('googleusercontent.com') && finalImages.some(img => img.url.includes('Generated_Image') || img.url.includes('capture_'))) {
            continue; // Skip the raw CDN link in favor of the captured one
          }

          try {
            const imgResponse = await axios.get(imgUrl, {
              type: 'arraybuffer',
              responseType: 'arraybuffer',
              timeout: 30000,
            } as any);
            const ext = imgUrl.includes('.png') ? '.png' : '.jpg';
            const filename = `${model}_${Date.now()}_${i}${ext}`;
            const filePath = path.join(downloadDir, filename);
            fs.writeFileSync(filePath, imgResponse.data);
            const staticUrl = `${apiBaseUrl}/api/static/generated_images/${filename}`;
            finalImages.push({ url: staticUrl, path: filePath });
          } catch (dlErr: any) {
            console.warn(`[ImageGeneration] Failed to download remote image ${i}: ${dlErr.message}`);
          }
        }
      }

      return {
        success: true,
        data: {
          text: result?.text || '',
          images: finalImages, // Returns objects with {url, path}
          json: result?.json || null,
          model,
        },
        files: finalImages.map(img => ({
          name: path.basename(img.path),
          type: 'image/png', // Default for generation
          size: fs.existsSync(img.path) ? fs.statSync(img.path).size : 0,
          filePath: img.path,
          url: img.url
        })),
        executionTime: this.endTime(startTime),
      };
    } catch (error: any) {
      const apiError = error.response?.data?.error || error.message || 'Unknown API error';
      return { success: false, error: apiError, executionTime: this.endTime(startTime) };
    }
  }
}
