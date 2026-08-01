import { FastifyInstance } from 'fastify';
import { HuggingFaceController } from '../controllers/huggingface.controller';

export async function huggingfaceRoutes(fastify: FastifyInstance) {
  // Search models
  fastify.get('/search', HuggingFaceController.searchModels);

  // Get model details
  fastify.get('/models/:modelId', HuggingFaceController.getModelDetails);

  // Get available task types
  fastify.get('/tasks', HuggingFaceController.getTaskTypes);
}

