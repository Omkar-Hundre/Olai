/**
 * File Storage Routes
 * API endpoints for managing files saved by File Writer nodes
 */

import { FastifyInstance } from 'fastify';
import { FileStorageService } from '../services/fileStorage.service';

export async function fileStorageRoutes(fastify: FastifyInstance) {
  // Save a file
  fastify.post('/save', async (request, reply) => {
    try {
      const userId = (request.user as any).id;
      const body = request.body as any;

      const file = await FileStorageService.saveFile(userId, {
        nodeId: body.nodeId || '',
        filename: body.filename || 'output.txt',
        displayName: body.displayName,
        content: body.content || '',
        format: body.format || 'text/plain',
        encoding: body.encoding || 'utf8',
        mode: body.mode || 'overwrite', // Pass mode to service
        metadata: body.metadata,
      });

      return reply.send({
        success: true,
        data: {
          ...file,
          size: file.size.toString(),
        },
      });
    } catch (error: any) {
      console.error('Error saving file:', error);
      return reply.status(500).send({
        success: false,
        error: error.message || 'Failed to save file',
      });
    }
  });

  // Get a file by ID
  fastify.get('/:fileId', async (request, reply) => {
    try {
      const userId = (request.user as any).id;
      const { fileId } = request.params as { fileId: string };

      const file = await FileStorageService.getFile(userId, fileId);

      if (!file) {
        return reply.status(404).send({
          success: false,
          error: 'File not found',
        });
      }

      return reply.send({
        success: true,
        data: {
          ...file,
          size: file.size.toString(),
        },
      });
    } catch (error: any) {
      console.error('Error getting file:', error);
      return reply.status(500).send({
        success: false,
        error: error.message || 'Failed to get file',
      });
    }
  });

  // Get all files for a node
  fastify.get('/node/:nodeId', async (request, reply) => {
    try {
      const userId = (request.user as any).id;
      const { nodeId } = request.params as { nodeId: string };

      const files = await FileStorageService.getFilesByNode(userId, nodeId);

      return reply.send({
        success: true,
        data: files.map(file => ({
          ...file,
          size: file.size.toString(),
        })),
      });
    } catch (error: any) {
      console.error('Error getting files by node:', error);
      return reply.status(500).send({
        success: false,
        error: error.message || 'Failed to get files',
      });
    }
  });

  // Get all files for user
  fastify.get('/', async (request, reply) => {
    try {
      const userId = (request.user as any).id;

      const files = await FileStorageService.getAllFiles(userId);

      return reply.send({
        success: true,
        data: files.map(file => ({
          ...file,
          size: file.size.toString(),
        })),
      });
    } catch (error: any) {
      console.error('Error getting all files:', error);
      return reply.status(500).send({
        success: false,
        error: error.message || 'Failed to get files',
      });
    }
  });

  // Download a file (returns file content as downloadable response)
  fastify.get('/:fileId/download', async (request, reply) => {
    try {
      const userId = (request.user as any).id;
      const { fileId } = request.params as { fileId: string };

      const file = await FileStorageService.getFile(userId, fileId);

      if (!file) {
        return reply.status(404).send({
          success: false,
          error: 'File not found',
        });
      }

      // Set headers for file download
      reply.header('Content-Type', file.format);
      reply.header('Content-Disposition', `attachment; filename="${file.filename}"`);
      reply.header('Content-Length', file.size.toString());

      return reply.send(file.content);
    } catch (error: any) {
      console.error('Error downloading file:', error);
      return reply.status(500).send({
        success: false,
        error: error.message || 'Failed to download file',
      });
    }
  });

  // Delete a file
  fastify.delete('/:fileId', async (request, reply) => {
    try {
      const userId = (request.user as any).id;
      const { fileId } = request.params as { fileId: string };

      const success = await FileStorageService.deleteFile(userId, fileId);

      if (!success) {
        return reply.status(404).send({
          success: false,
          error: 'File not found',
        });
      }

      return reply.send({
        success: true,
        message: 'File deleted successfully',
      });
    } catch (error: any) {
      console.error('Error deleting file:', error);
      return reply.status(500).send({
        success: false,
        error: error.message || 'Failed to delete file',
      });
    }
  });

  // Delete all files for a node
  fastify.delete('/node/:nodeId', async (request, reply) => {
    try {
      const userId = (request.user as any).id;
      const { nodeId } = request.params as { nodeId: string };

      const count = await FileStorageService.deleteFilesByNode(userId, nodeId);

      return reply.send({
        success: true,
        message: `Deleted ${count} file(s)`,
        count,
      });
    } catch (error: any) {
      console.error('Error deleting files by node:', error);
      return reply.status(500).send({
        success: false,
        error: error.message || 'Failed to delete files',
      });
    }
  });
}

