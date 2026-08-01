import { FastifyRequest, FastifyReply } from 'fastify';
import { HuggingFaceService, SearchParams } from '../services/huggingface.service';
import { prisma } from '../db/client';

const huggingFaceService = new HuggingFaceService();

interface SearchQueryParams {
  query: string;
  page?: string;
  limit?: string;
  sort?: 'downloads' | 'likes' | 'trending' | 'recent';
  library?: string;
  language?: string;
  license?: string;
}

interface ModelDetailsParams {
  modelId: string;
}

export class HuggingFaceController {
  /**
   * Search models
   * GET /api/huggingface/search
   */
  static async searchModels(
    request: FastifyRequest<{ Querystring: SearchQueryParams }>,
    reply: FastifyReply
  ) {
    try {
      let userId = (request.user as any)?.userId;

      // If no userId (test or bypass mode), try to find a valid user in DB
      if (!userId) {
        const firstUser = await prisma.user.findFirst({ select: { id: true } });
        userId = firstUser?.id || 'test-user';
      }
      const { query, page, limit, sort, library, language, license } = request.query;

      if (!query) {
        return reply.status(400).send({ error: 'Query parameter is required' });
      }

      const searchParams: SearchParams = {
        query,
        page: page ? parseInt(page) : 1,
        limit: limit ? parseInt(limit) : 10,
        sort: sort || 'downloads',
        filter: {
          library,
          language,
          license,
        },
      };

      const results = await huggingFaceService.searchModels(searchParams, userId);

      return reply.send(results);
    } catch (error) {
      console.error('Error in searchModels:', error);
      return reply.status(500).send({ error: 'Failed to search models' });
    }
  }

  /**
   * Get model details
   * GET /api/huggingface/models/:modelId
   */
  static async getModelDetails(
    request: FastifyRequest<{ Params: { modelId: string } }>,
    reply: FastifyReply
  ) {
    try {
      const { modelId } = request.params;

      // Decode the modelId (it might be URL encoded)
      const decodedModelId = decodeURIComponent(modelId);

      const model = await huggingFaceService.getModelDetails(decodedModelId);

      return reply.send(model);
    } catch (error) {
      console.error('Error in getModelDetails:', error);
      return reply.status(500).send({ error: 'Failed to fetch model details' });
    }
  }

  /**
   * Get available task types
   * GET /api/huggingface/tasks
   */
  static async getTaskTypes(
    request: FastifyRequest,
    reply: FastifyReply
  ) {
    try {
      const tasks = [
        { id: 'text-to-image', name: 'Text to Image', description: 'Generate images from text descriptions' },
        { id: 'image-to-text', name: 'Image to Text', description: 'Generate text descriptions from images' },
        { id: 'text-generation', name: 'Text Generation', description: 'Generate text continuations' },
        { id: 'text-classification', name: 'Text Classification', description: 'Classify text into categories' },
        { id: 'translation', name: 'Translation', description: 'Translate text between languages' },
        { id: 'summarization', name: 'Summarization', description: 'Summarize long texts' },
        { id: 'question-answering', name: 'Question Answering', description: 'Answer questions based on context' },
        { id: 'text-to-speech', name: 'Text to Speech', description: 'Convert text to speech' },
        { id: 'automatic-speech-recognition', name: 'Speech Recognition', description: 'Convert speech to text' },
        { id: 'image-classification', name: 'Image Classification', description: 'Classify images into categories' },
        { id: 'object-detection', name: 'Object Detection', description: 'Detect objects in images' },
        { id: 'image-segmentation', name: 'Image Segmentation', description: 'Segment images into regions' },
        { id: 'text-to-video', name: 'Text to Video', description: 'Generate videos from text' },
        { id: 'image-to-image', name: 'Image to Image', description: 'Transform images' },
        { id: 'zero-shot-classification', name: 'Zero-Shot Classification', description: 'Classify without training' },
        { id: 'fill-mask', name: 'Fill Mask', description: 'Fill masked tokens in text' },
        { id: 'token-classification', name: 'Token Classification', description: 'Classify tokens (NER)' },
        { id: 'sentence-similarity', name: 'Sentence Similarity', description: 'Measure text similarity' },
        { id: 'feature-extraction', name: 'Feature Extraction', description: 'Extract embeddings' },
        { id: 'audio-classification', name: 'Audio Classification', description: 'Classify audio' },
        { id: 'depth-estimation', name: 'Depth Estimation', description: 'Estimate depth from images' },
        { id: 'image-to-3d', name: 'Image to 3D', description: 'Generate 3D models from images' },
      ];

      return reply.send(tasks);
    } catch (error) {
      console.error('Error in getTaskTypes:', error);
      return reply.status(500).send({ error: 'Failed to fetch task types' });
    }
  }
}

