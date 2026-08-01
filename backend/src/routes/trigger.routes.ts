import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { triggerService } from '../services/trigger.service';
import { logger } from '../utils/logger';

export async function triggerRoutes(fastify: FastifyInstance) {

  /**
   * Register a node as an active trigger
   */
  fastify.post('/register', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const { nodeId, type, settings } = request.body as any;
      
      if (!nodeId || !type) {
        return reply.status(400).send({ success: false, error: 'nodeId and type are required' });
      }

      await triggerService.register(nodeId, type, settings || {});
      
      // If we are already in "streaming" mode, make sure the loop is running
      triggerService.startPolling();

      return reply.send({
        success: true,
        message: `Trigger registered: ${type}`,
        nodeId,
      });
    } catch (error: any) {
      logger.error(`[TriggerRoutes] Register error: ${error.message}`);
      return reply.status(500).send({ success: false, error: error.message });
    }
  });

  /**
   * Unregister a specific trigger
   */
  fastify.delete('/:nodeId', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const { nodeId } = request.params as any;
      triggerService.unregister(nodeId);
      return reply.send({ success: true, message: `Trigger unregistered: ${nodeId}` });
    } catch (error: any) {
      return reply.status(500).send({ success: false, error: error.message });
    }
  });

  /**
   * Unregister all triggers
   */
  fastify.delete('/', async (request: FastifyRequest, reply: FastifyReply) => {
    triggerService.unregisterAll();
    triggerService.stopPolling();
    return reply.send({ success: true, message: 'All triggers unregistered and polling stopped' });
  });

  /**
   * Poll all active triggers for events
   */
  fastify.get('/poll', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      // DRAIN events from the background queue instead of starting a new poll
      const events = triggerService.drainEvents();
      if (events.length > 0) {
        logger.info(`[TriggerRoutes] Polling found ${events.length} pending events. Sending to frontend.`);
      }
      return reply.send({
        success: true,
        triggered: events.length > 0,
        events,
      });
    } catch (error: any) {
      logger.error(`[TriggerRoutes] Poll error: ${error.message}`);
      return reply.status(500).send({ success: false, error: error.message });
    }
  });

  /**
   * Start/Stop global polling
   */
  fastify.post('/start', async (request: FastifyRequest, reply: FastifyReply) => {
    triggerService.startPolling();
    return reply.send({ success: true });
  });

  fastify.post('/stop', async (request: FastifyRequest, reply: FastifyReply) => {
    triggerService.stopPolling();
    return reply.send({ success: true });
  });

  fastify.post('/pause', async (request: FastifyRequest, reply: FastifyReply) => {
    triggerService.pausePolling();
    return reply.send({ success: true, message: 'Polling globally paused' });
  });

  fastify.post('/resume', async (request: FastifyRequest, reply: FastifyReply) => {
    triggerService.resumePolling();
    return reply.send({ success: true, message: 'Polling globally resumed' });
  });

  /**
   * Webhook receiver (public-facing endpoint)
   * External services POST to: /api/triggers/webhook/:endpointId
   */
  fastify.post('/webhook/:endpointId', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const { endpointId } = request.params as any;
      const payload = request.body;
      
      // Check if the endpoint is registered
      const registered = triggerService.getRegisteredEndpoints();
      if (!registered.includes(endpointId)) {
        return reply.status(404).send({ success: false, error: 'Webhook endpoint not found' });
      }

      triggerService.pushWebhookEvent(endpointId, payload);
      
      return reply.send({
        success: true,
        message: 'Webhook event received',
        endpointId,
      });
    } catch (error: any) {
      logger.error(`[TriggerRoutes] Webhook error: ${error.message}`);
      return reply.status(500).send({ success: false, error: error.message });
    }
  });

  /**
   * Reseed a trigger to update its baseline (ignoring workflow output)
   */
  fastify.post('/reseed/:nodeId', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const { nodeId } = request.params as any;
      await triggerService.reseed(nodeId);
      return reply.send({ success: true, message: `Trigger reseeded: ${nodeId}` });
    } catch (error: any) {
      return reply.status(500).send({ success: false, error: error.message });
    }
  });
}
