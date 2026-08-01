import { FastifyInstance } from 'fastify';
import { downloadedModelsService } from '../services/downloaded-models.service';

export async function downloadedModelsRoutes(fastify: FastifyInstance) {
    fastify.get('/', async (request, reply) => {
        try {
            const userId = (request.user as any)?.id || 'local-user';
            const models = await downloadedModelsService.getDownloadedModels(userId);
            return { success: true, data: models };
        } catch (error: any) {
            reply.status(500).send({ success: false, message: error.message });
        }
    });

    fastify.get('/stats', async (request, reply) => {
        try {
            const userId = (request.user as any)?.id || 'local-user';
            const stats = await downloadedModelsService.getStorageStats(userId);
            return { success: true, data: stats };
        } catch (error: any) {
            reply.status(500).send({ success: false, message: error.message });
        }
    });

    fastify.get('/:modelId', async (request, reply) => {
        try {
            const { modelId } = request.params as any;
            const userId = (request.user as any)?.id || 'local-user';
            const model = await downloadedModelsService.getDownloadedModel(decodeURIComponent(modelId), userId);
            return { success: true, data: model };
        } catch (error: any) {
            reply.status(500).send({ success: false, message: error.message });
        }
    });

    fastify.delete('/:modelId', async (request, reply) => {
        try {
            const { modelId } = request.params as any;
            const userId = (request.user as any)?.id || 'local-user';
            await downloadedModelsService.deleteDownloadedModel(decodeURIComponent(modelId), userId);
            return { success: true };
        } catch (error: any) {
            reply.status(500).send({ success: false, message: error.message });
        }
    });
}
