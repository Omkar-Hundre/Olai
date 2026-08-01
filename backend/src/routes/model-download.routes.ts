import { FastifyInstance } from 'fastify';
import { modelDownloadService } from '../services/model-download.service';

export async function modelDownloadRoutes(fastify: FastifyInstance) {
    fastify.post('/download', async (request, reply) => {
        try {
            const { modelId, modelName, task, estimatedSize } = request.body as any;
            const userId = (request.user as any)?.id || 'local-user';
            const result = await modelDownloadService.downloadModel(userId, modelId, modelName, task, estimatedSize);
            return { success: true, data: result };
        } catch (error: any) {
            reply.status(500).send({ success: false, message: error.message });
        }
    });

    fastify.get('/download/:downloadId/progress', async (request, reply) => {
        try {
            const { downloadId } = request.params as any;
            const progress = await modelDownloadService.getDownloadProgress(downloadId);
            return { success: true, data: progress };
        } catch (error: any) {
            reply.status(500).send({ success: false, message: error.message });
        }
    });

    fastify.post('/download/cancel', async (request, reply) => {
        try {
            const { downloadId } = request.body as any;
            await modelDownloadService.cancelDownload(downloadId);
            return { success: true };
        } catch (error: any) {
            reply.status(500).send({ success: false, message: error.message });
        }
    });

    fastify.get('/download/active/user', async (request, reply) => {
        try {
            const userId = (request.user as any)?.id || 'local-user';
            const downloads = await modelDownloadService.getActiveDownloadsByUser(userId);
            return { success: true, data: downloads };
        } catch (error: any) {
            reply.status(500).send({ success: false, message: error.message });
        }
    });
}
