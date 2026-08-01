import { FastifyRequest, FastifyReply } from 'fastify';
import { systemService } from '../services/system.service';
import { logger } from '../utils/logger';

export const systemController = {
  async getSystemInfo(req: FastifyRequest, res: FastifyReply) {
    try {
      const userId = (req as any).user?.id;
      if (!userId) {
        return res.status(401).send({ error: 'Unauthorized' });
      }

      const systemInfo = await systemService.getLatestSystemInfo(userId);
      res.send(systemInfo);
    } catch (error) {
      logger.error('Failed to get system info:', error);
      res.status(500).send({ error: 'Failed to get system info' });
    }
  },

  async saveSystemInfo(req: FastifyRequest, res: FastifyReply) {
    try {
      const userId = (req as any).user?.id;
      if (!userId) {
        return res.status(401).send({ error: 'Unauthorized' });
      }

      const body = req.body as Partial<{ cpu: any; memory: any; storage: any; gpu: any; }>;
      const systemInfoData = {
        ...body,
        userId,
        timestamp: new Date().toISOString(),
      };

      const systemInfo = await systemService.saveSystemInfo(systemInfoData as any);
      res.status(201).send(systemInfo);
    } catch (error) {
      logger.error('Failed to save system info:', error);
      res.status(500).send({ error: 'Failed to save system info' });
    }
  },

  async updateSystemInfo(req: FastifyRequest, res: FastifyReply) {
    try {
      const { id } = req.params as { id: string };
      const userId = (req as any).user?.id;
      
      if (!userId) {
        return res.status(401).send({ error: 'Unauthorized' });
      }

      const systemInfo = await systemService.updateSystemInfo(id, req.body as any, userId);
      res.send(systemInfo);
    } catch (error) {
      logger.error('Failed to update system info:', error);
      res.status(500).send({ error: 'Failed to update system info' });
    }
  },

  async deleteSystemInfo(req: FastifyRequest, res: FastifyReply) {
    try {
      const { id } = req.params as { id: string };
      const userId = (req as any).user?.id;
      
      if (!userId) {
        return res.status(401).send({ error: 'Unauthorized' });
      }

      await systemService.deleteSystemInfo(id, userId);
      res.status(204).send();
    } catch (error) {
      logger.error('Failed to delete system info:', error);
      res.status(500).send({ error: 'Failed to delete system info' });
    }
  },

  async getSystemHistory(req: FastifyRequest, res: FastifyReply) {
    try {
      const userId = (req as any).user?.id;
      if (!userId) {
        return res.status(401).send({ error: 'Unauthorized' });
      }

      const history = await systemService.getSystemHistory(userId);
      res.send(history);
    } catch (error) {
      logger.error('Failed to get system history:', error);
      res.status(500).send({ error: 'Failed to get system history' });
    }
  },

  async collectSystemInfo(req: FastifyRequest, res: FastifyReply) {
    try {
      const userId = (req as any).user?.id;
      if (!userId) {
        return res.status(401).send({ error: 'Unauthorized' });
      }

      // Collect system information using Node.js APIs
      const systemInfo = await systemService.collectSystemInfo();
      systemInfo.userId = userId;
      systemInfo.timestamp = new Date().toISOString();

      // Save to database
      const savedInfo = await systemService.saveSystemInfo(systemInfo);
      res.send(savedInfo);
    } catch (error) {
      logger.error('Failed to collect system info:', error);
      res.status(500).send({ error: 'Failed to collect system info' });
    }
  },
};
