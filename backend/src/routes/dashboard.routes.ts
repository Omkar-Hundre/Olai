import { FastifyInstance } from 'fastify';
import { DashboardService } from '../services/dashboard.service';

export async function dashboardRoutes(fastify: FastifyInstance) {
  const dashboardService = new DashboardService();

  // Get dashboard overview/meta data
  fastify.get('/overview', async (request, reply) => {
    try {
      const userId = (request.user as any).id;
      const overview = await dashboardService.getOverview(userId);
      
      return reply.send({
        success: true,
        data: overview,
      });
    } catch (error: any) {
      return reply.status(500).send({
        success: false,
        error: error.message || 'Failed to fetch overview',
      });
    }
  });

  // Get installed models
  fastify.get('/models', async (request, reply) => {
    try {
      const userId = (request.user as any).id;
      const models = await dashboardService.getModels(userId);
      
      return reply.send({
        success: true,
        data: models,
      });
    } catch (error: any) {
      return reply.status(500).send({
        success: false,
        error: error.message || 'Failed to fetch models',
      });
    }
  });

  // Get integrations
  fastify.get('/integrations', async (request, reply) => {
    try {
      const userId = (request.user as any).id;
      const integrations = await dashboardService.getIntegrations(userId);
      
      return reply.send({
        success: true,
        data: integrations,
      });
    } catch (error: any) {
      return reply.status(500).send({
        success: false,
        error: error.message || 'Failed to fetch integrations',
      });
    }
  });

  // Get plugins
  fastify.get('/plugins', async (request, reply) => {
    try {
      const userId = (request.user as any).id;
      const plugins = await dashboardService.getPlugins(userId);
      
      return reply.send({
        success: true,
        data: plugins,
      });
    } catch (error: any) {
      return reply.status(500).send({
        success: false,
        error: error.message || 'Failed to fetch plugins',
      });
    }
  });

  // Get activity updates
  fastify.get('/activity', async (request, reply) => {
    try {
      const userId = (request.user as any).id;
      const activity = await dashboardService.getActivity(userId);
      
      return reply.send({
        success: true,
        data: activity,
      });
    } catch (error: any) {
      return reply.status(500).send({
        success: false,
        error: error.message || 'Failed to fetch activity',
      });
    }
  });

  // Get health metrics
  fastify.get('/health-metrics', async (request, reply) => {
    try {
      const userId = (request.user as any).id;
      const metrics = await dashboardService.getHealthMetrics(userId);
      
      return reply.send({
        success: true,
        data: metrics,
      });
    } catch (error: any) {
      return reply.status(500).send({
        success: false,
        error: error.message || 'Failed to fetch health metrics',
      });
    }
  });

  // Get recent projects
  fastify.get('/recent-projects', async (request, reply) => {
    try {
      const userId = (request.user as any).id;
      const projects = await dashboardService.getRecentProjects(userId);
      
      return reply.send({
        success: true,
        data: projects,
      });
    } catch (error: any) {
      return reply.status(500).send({
        success: false,
        error: error.message || 'Failed to fetch recent projects',
      });
    }
  });

  // Get workflow templates
  fastify.get('/templates', async (request, reply) => {
    try {
      const templates = await dashboardService.getTemplates();
      
      return reply.send({
        success: true,
        data: templates,
      });
    } catch (error: any) {
      return reply.status(500).send({
        success: false,
        error: error.message || 'Failed to fetch templates',
      });
    }
  });

  // Get system status
  fastify.get('/system-status', async (request, reply) => {
    try {
      const status = await dashboardService.getSystemStatus();
      
      return reply.send({
        success: true,
        data: status,
      });
    } catch (error: any) {
      return reply.status(500).send({
        success: false,
        error: error.message || 'Failed to fetch system status',
      });
    }
  });
}

