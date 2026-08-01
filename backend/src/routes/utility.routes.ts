import { FastifyInstance } from 'fastify';
import { logger } from '../utils/logger';
import fs from 'fs';
import path from 'path';
import os from 'os';

export async function utilityRoutes(fastify: FastifyInstance) {
  // Empty utility routes - kept for future use or basic health checks if needed
  // Redundant scraper and youtube endpoints removed to align with frontend nodes

  fastify.get('/utility/health', async (request, reply) => {
    return { success: true, message: 'Utility subsystem is active' };
  });
}
