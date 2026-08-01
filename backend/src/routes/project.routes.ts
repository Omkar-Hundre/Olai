import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { projectService } from '../services/project.service';
import { logger } from '../utils/logger';

export async function projectRoutes(fastify: FastifyInstance) {
  
  /**
   * Phase 1: Analyze prompt for missing details (MCQs)
   */
  fastify.post('/analyze', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const { prompt, nodeRegistry } = request.body as any;
      
      if (!prompt) {
        return reply.status(400).send({ success: false, error: 'Prompt is required' });
      }

      const analysis = await projectService.analyzePrompt(prompt, nodeRegistry);
      
      return reply.send({
        success: true,
        ...analysis
      });
    } catch (error: any) {
      logger.error(`[ProjectRoutes] Analyze error: ${error.message}`);
      return reply.status(500).send({ success: false, error: error.message });
    }
  });

  /**
   * Phase 2: Generate final title and workflow JSON
   */
  fastify.post('/generate', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const userId = (request.user as any).id;
      const { prompt, answers, nodeRegistry } = request.body as any;

      if (!prompt || !answers || !nodeRegistry) {
        return reply.status(400).send({ success: false, error: 'Prompt, answers, and nodeRegistry are required' });
      }

      const project = await projectService.generateProject(userId, prompt, answers, nodeRegistry);
      
      return reply.send({
        success: true,
        project
      });
    } catch (error: any) {
      logger.error(`[ProjectRoutes] Generate error: ${error.message}`);
      return reply.status(500).send({ success: false, error: error.message });
    }
  });

  /**
   * Phase 3: Get individual project details
   */
  fastify.get('/:id', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const userId = (request.user as any).id;
      const { id } = request.params as any;

      const project = await projectService.getProjectDetails(id, userId);
      
      return reply.send({
        success: true,
        project
      });
    } catch (error: any) {
      logger.error(`[ProjectRoutes] Get project error: ${error.message}`);
      return reply.status(500).send({ success: false, error: error.message });
    }
  });

  /**
   * Phase 4: Update workflow via AI
   */
  fastify.post('/:id/update-workflow', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const userId = (request.user as any).id;
      const { id } = request.params as any;
      const { prompt, currentWorkflow, nodeRegistry } = request.body as any;

      const updatedWorkflow = await projectService.updateWorkflow(
        userId, 
        id, 
        prompt, 
        currentWorkflow, 
        nodeRegistry
      );
      
      return reply.send({
        success: true,
        workflow: updatedWorkflow
      });
    } catch (error: any) {
      logger.error(`[ProjectRoutes] Update workflow error: ${error.message}`);
      return reply.status(500).send({ success: false, error: error.message });
    }
  });
}
