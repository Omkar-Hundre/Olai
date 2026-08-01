import { FastifyInstance } from 'fastify';
import { systemController } from '../controllers/system.controller';

export async function systemRoutes(fastify: FastifyInstance) {
  // System information routes
  fastify.get('/info', systemController.getSystemInfo);
  fastify.post('/info', systemController.saveSystemInfo);
  fastify.put('/info/:id', systemController.updateSystemInfo);
  fastify.delete('/info/:id', systemController.deleteSystemInfo);
  fastify.get('/history', systemController.getSystemHistory);
  fastify.post('/collect', systemController.collectSystemInfo);
}
