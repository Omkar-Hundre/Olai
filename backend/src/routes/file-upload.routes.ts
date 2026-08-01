/**
 * File Upload Routes
 * Handles file uploads with disk and database storage
 */

import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import multipart from '@fastify/multipart';
import { FileUploadService } from '../services/file-upload.service';
import { logger } from '../utils/logger';
import { Readable } from 'stream';

export async function fileUploadRoutes(fastify: FastifyInstance) {
  // Register multipart support for file uploads
  await fastify.register(multipart, {
    limits: {
      fileSize: 100 * 1024 * 1024, // 100MB
      files: 10, // Allow multiple files
    },
  });

  // Initialize upload service
  FileUploadService.initialize();

  // Upload file endpoint
  fastify.post('/upload', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const userId = (request.user as any)?.id;
      if (!userId) {
        return reply.status(401).send({
          success: false,
          error: 'Unauthorized',
          message: 'User authentication required',
        });
      }

      const data = await request.file();
      if (!data) {
        return reply.status(400).send({
          success: false,
          error: 'No file provided',
          message: 'Please provide a file to upload',
        });
      }

      // Extract metadata from form fields if provided
      const getFieldValue = (field: any): string | undefined => {
        if (!field) return undefined;
        if (typeof field === 'string') return field;
        if (field.value) return String(field.value);
        if (Buffer.isBuffer(field)) return field.toString('utf-8');
        return String(field);
      };

      const displayName = getFieldValue(data.fields?.displayName);
      const metadataStr = getFieldValue(data.fields?.metadata);
      let metadata: any = {};

      if (metadataStr) {
        try {
          metadata = JSON.parse(metadataStr);
        } catch (e) {
          // Ignore JSON parse errors
        }
      }

      // Add dimensions if provided
      if (data.fields?.dimensions) {
        try {
          const dims = getFieldValue(data.fields.dimensions);
          if (dims) {
            metadata.dimensions = JSON.parse(dims);
          }
        } catch (e) {
          // Ignore
        }
      }

      // Add duration if provided
      if (data.fields?.duration) {
        const duration = getFieldValue(data.fields.duration);
        if (duration) {
          metadata.duration = parseFloat(duration);
        }
      }

      // Add thumbnail if provided
      if (data.fields?.thumbnail) {
        metadata.thumbnail = getFieldValue(data.fields.thumbnail);
      }

      if (displayName) {
        metadata.displayName = displayName;
      }

      // Upload file
      const fileBuffer = await data.toBuffer();

      // Validate file is not empty
      if (!fileBuffer || fileBuffer.length === 0) {
        logger.error('Empty file upload attempted', { userId, filename: data.filename });
        return reply.status(400).send({
          success: false,
          error: 'Empty file',
          message: 'The uploaded file is empty (0 bytes). Please ensure the file contains data before uploading.',
        });
      }

      const fileStream = Readable.from(fileBuffer);

      const uploadedFile = await FileUploadService.uploadFile(
        userId,
        fileStream,
        data.filename || 'unknown',
        data.mimetype || 'application/octet-stream',
        fileBuffer.length,
        metadata
      );

      logger.info(`File uploaded by user ${userId}: ${uploadedFile.originalName}`);

      return reply.status(201).send({
        success: true,
        data: uploadedFile,
        message: 'File uploaded successfully',
      });
    } catch (error: any) {
      logger.error('File upload failed:', error);
      return reply.status(500).send({
        success: false,
        error: 'Upload failed',
        message: error.message || 'Unknown error occurred',
      });
    }
  });

  // Upload multiple files endpoint
  fastify.post('/upload/multiple', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const userId = (request.user as any)?.id;
      if (!userId) {
        return reply.status(401).send({
          success: false,
          error: 'Unauthorized',
          message: 'User authentication required',
        });
      }

      const files = await request.saveRequestFiles();
      if (!files || files.length === 0) {
        return reply.status(400).send({
          success: false,
          error: 'No files provided',
          message: 'Please provide files to upload',
        });
      }

      const uploadedFiles = [];

      for (const file of files) {
        try {
          const fileBuffer = await file.toBuffer();
          const fileStream = require('stream').Readable.from(fileBuffer);

          const uploadedFile = await FileUploadService.uploadFile(
            userId,
            fileStream,
            file.filename || 'unknown',
            file.mimetype || 'application/octet-stream',
            fileBuffer.length,
            {}
          );

          uploadedFiles.push(uploadedFile);
        } catch (error: any) {
          logger.error(`Failed to upload file ${file.filename}:`, error);
          // Continue with other files
        }
      }

      if (uploadedFiles.length === 0) {
        return reply.status(500).send({
          success: false,
          error: 'All uploads failed',
          message: 'Failed to upload any files',
        });
      }

      return reply.status(201).send({
        success: true,
        data: uploadedFiles,
        message: `Successfully uploaded ${uploadedFiles.length} file(s)`,
      });
    } catch (error: any) {
      logger.error('Multiple file upload failed:', error);
      return reply.status(500).send({
        success: false,
        error: 'Upload failed',
        message: error.message || 'Unknown error occurred',
      });
    }
  });

  // Get file by ID
  fastify.get('/uploaded/:fileId', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const userId = (request.user as any)?.id;
      const { fileId } = request.params as { fileId: string };

      const file = await FileUploadService.getFile(fileId, userId);

      if (!file) {
        return reply.status(404).send({
          success: false,
          error: 'File not found',
          message: 'The requested file does not exist',
        });
      }

      return reply.send({
        success: true,
        data: file,
      });
    } catch (error: any) {
      logger.error('Failed to get file:', error);
      return reply.status(500).send({
        success: false,
        error: 'Failed to get file',
        message: error.message || 'Unknown error occurred',
      });
    }
  });

  // Download file
  fastify.get('/uploaded/:fileId/download', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const userId = (request.user as any)?.id;
      const { fileId } = request.params as { fileId: string };

      const file = await FileUploadService.getFile(fileId, userId);

      if (!file) {
        return reply.status(404).send({
          success: false,
          error: 'File not found',
        });
      }

      const fileStream = await FileUploadService.getFileStream(fileId, userId);

      if (!fileStream) {
        return reply.status(404).send({
          success: false,
          error: 'File not found on disk',
        });
      }

      reply.header('Content-Disposition', `attachment; filename="${file.originalName}"`);
      reply.type(file.mimeType);
      reply.send(fileStream);

    } catch (error: any) {
      logger.error('Failed to download file:', error);
      return reply.status(500).send({
        success: false,
        error: 'Download failed',
        message: error.message || 'Unknown error occurred',
      });
    }
  });

  // Stream file (for viewing)
  fastify.get('/uploaded/:fileId/stream', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const userId = (request.user as any)?.id;
      const { fileId } = request.params as { fileId: string };

      const file = await FileUploadService.getFile(fileId, userId);

      if (!file) {
        return reply.status(404).send({
          success: false,
          error: 'File not found',
        });
      }

      const fileStream = await FileUploadService.getFileStream(fileId, userId);

      if (!fileStream) {
        return reply.status(404).send({
          success: false,
          error: 'File not found on disk',
        });
      }

      reply.type(file.mimeType);
      reply.header('Content-Disposition', `inline; filename="${file.originalName}"`);

      // Handle premature stream closing
      fileStream.on('error', (err) => {
        logger.error(`[Stream] Error during streaming ${fileId}:`, err);
      });

      return reply.send(fileStream);

    } catch (error: any) {
      logger.error('Failed to stream file:', error);
      return reply.status(500).send({
        success: false,
        error: 'Stream failed',
        message: error.message || 'Unknown error occurred',
      });
    }
  });

  // Get user's files
  fastify.get('/uploaded', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const userId = (request.user as any)?.id;
      if (!userId) {
        return reply.status(401).send({
          success: false,
          error: 'Unauthorized',
        });
      }

      const query = request.query as any;
      const fileType = query.fileType;
      const limit = query.limit ? parseInt(query.limit, 10) : undefined;
      const offset = query.offset ? parseInt(query.offset, 10) : undefined;

      const files = await FileUploadService.getUserFiles(userId, {
        fileType,
        limit,
        offset,
      });

      return reply.send({
        success: true,
        data: files,
        count: files.length,
      });
    } catch (error: any) {
      logger.error('Failed to get user files:', error);
      return reply.status(500).send({
        success: false,
        error: 'Failed to get files',
        message: error.message || 'Unknown error occurred',
      });
    }
  });

  // Delete file
  fastify.delete('/uploaded/:fileId', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const userId = (request.user as any)?.id;
      if (!userId) {
        return reply.status(401).send({
          success: false,
          error: 'Unauthorized',
        });
      }

      const { fileId } = request.params as { fileId: string };

      const deleted = await FileUploadService.deleteFile(fileId, userId);

      if (!deleted) {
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
      logger.error('Failed to delete file:', error);
      return reply.status(500).send({
        success: false,
        error: 'Delete failed',
        message: error.message || 'Unknown error occurred',
      });
    }
  });
}

