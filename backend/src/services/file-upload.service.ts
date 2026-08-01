/**
 * File Upload Service
 * Handles file uploads to disk and database storage
 */

import { prisma } from '../db/client';
import { createWriteStream, existsSync, mkdirSync, statSync } from 'fs';
import { join } from 'path';
import { v4 as uuidv4 } from 'uuid';
import { pipeline } from 'stream/promises';
import { createReadStream } from 'fs';
import { logger } from '../utils/logger';
import crypto from 'crypto';

export interface UploadedFileData {
  id: string;
  userId: string;
  originalName: string;
  storedName: string;
  displayName?: string;
  mimeType: string;
  fileType: 'image' | 'video' | 'audio' | 'document' | 'other';
  size: number; // Number instead of bigint for JSON serialization
  filePath: string;
  url?: string;
  dimensions?: { width: number; height: number };
  duration?: number;
  thumbnail?: string;
  metadata?: any;
  createdAt: Date;
  updatedAt: Date;
}

export class FileUploadService {
  private static uploadDir = join(process.cwd(), 'uploads', 'files');
  private static maxFileSize = 100 * 1024 * 1024; // 100MB

  /**
   * Initialize upload directory
   */
  static initialize(): void {
    if (!existsSync(this.uploadDir)) {
      mkdirSync(this.uploadDir, { recursive: true });
      logger.info(`Created upload directory: ${this.uploadDir}`);
    }
  }

  /**
   * Detect file type from MIME type
   */
  static detectFileType(mimeType: string): 'image' | 'video' | 'audio' | 'document' | 'other' {
    if (mimeType.startsWith('image/')) return 'image';
    if (mimeType.startsWith('video/')) return 'video';
    if (mimeType.startsWith('audio/')) return 'audio';
    if (mimeType.includes('pdf') || mimeType.includes('document') || mimeType.includes('text/')) {
      return 'document';
    }
    return 'other';
  }

  /**
   * Generate unique filename
   */
  static generateFileName(originalName: string): string {
    const extension = originalName.split('.').pop() || '';
    const baseName = originalName.replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9]/g, '_');
    const timestamp = Date.now();
    const random = uuidv4().substring(0, 8);
    return `${baseName}_${timestamp}_${random}.${extension}`;
  }

  /**
   * Calculate file hash
   */
  static async calculateFileHash(filePath: string): Promise<string> {
    return new Promise((resolve, reject) => {
      const hash = crypto.createHash('sha256');
      const stream = createReadStream(filePath);

      stream.on('data', (chunk) => hash.update(chunk));
      stream.on('end', () => resolve(hash.digest('hex')));
      stream.on('error', reject);
    });
  }

  /**
   * Save file to disk
   */
  static async saveFileToDisk(
    fileStream: NodeJS.ReadableStream,
    storedName: string
  ): Promise<string> {
    this.initialize();

    const filePath = join(this.uploadDir, storedName);
    const writeStream = createWriteStream(filePath);

    await pipeline(fileStream, writeStream);

    return filePath;
  }

  /**
   * Upload and save file (disk + database)
   */
  static async uploadFile(
    userId: string,
    fileStream: NodeJS.ReadableStream,
    originalName: string,
    mimeType: string,
    size: number,
    metadata?: {
      displayName?: string;
      dimensions?: { width: number; height: number };
      duration?: number;
      thumbnail?: string;
      [key: string]: any;
    }
  ): Promise<UploadedFileData> {
    try {
      // Validate file size
      if (size > this.maxFileSize) {
        throw new Error(`File size ${size} exceeds maximum ${this.maxFileSize}`);
      }

      // Generate unique filename
      const storedName = this.generateFileName(originalName);

      // Detect file type
      const fileType = this.detectFileType(mimeType);

      // Save file to disk
      const filePath = await this.saveFileToDisk(fileStream, storedName);

      // Save to database first (to get the ID)
      const uploadedFile = await prisma.uploadedFile.create({
        data: {
          userId,
          originalName,
          storedName,
          displayName: metadata?.displayName || originalName,
          mimeType,
          fileType,
          size: BigInt(size),
          filePath,
          url: null, // Will be set after creation
          dimensions: metadata?.dimensions ? JSON.stringify(metadata.dimensions) : null,
          duration: metadata?.duration || null,
          thumbnail: metadata?.thumbnail || null,
          metadata: metadata ? JSON.stringify(metadata) : null,
          status: 'active',
        },
      });

      // Generate public static URL
      const apiBaseUrl = process.env.VITE_API_URL || process.env.API_URL || 'http://localhost:9000';
      const finalUrl = `${apiBaseUrl}/api/static/${storedName}`;

      // Update with actual URL
      await prisma.uploadedFile.update({
        where: { id: uploadedFile.id },
        data: { url: finalUrl },
      });
      uploadedFile.url = finalUrl;

      logger.info(`File uploaded: ${originalName} (${size} bytes) -> ${storedName}`);

      return {
        id: uploadedFile.id,
        userId: uploadedFile.userId,
        originalName: uploadedFile.originalName,
        storedName: uploadedFile.storedName,
        displayName: uploadedFile.displayName || undefined,
        mimeType: uploadedFile.mimeType,
        fileType: uploadedFile.fileType as any,
        size: Number(uploadedFile.size), // Convert BigInt to Number for JSON serialization
        filePath: uploadedFile.filePath,
        url: uploadedFile.url || undefined,
        dimensions: uploadedFile.dimensions ? JSON.parse(uploadedFile.dimensions) : undefined,
        duration: uploadedFile.duration || undefined,
        thumbnail: uploadedFile.thumbnail || undefined,
        metadata: uploadedFile.metadata ? JSON.parse(uploadedFile.metadata) : undefined,
        createdAt: uploadedFile.createdAt,
        updatedAt: uploadedFile.updatedAt,
      };
    } catch (error) {
      logger.error('File upload failed:', error);
      throw error;
    }
  }

  /**
   * Get file by ID
   */
  static async getFile(fileId: string, userId?: string): Promise<UploadedFileData | null> {
    try {
      const file = await prisma.uploadedFile.findFirst({
        where: {
          id: fileId,
          ...(userId && { userId }),
          status: 'active',
        },
      });

      if (!file) return null;

      return {
        id: file.id,
        userId: file.userId,
        originalName: file.originalName,
        storedName: file.storedName,
        displayName: file.displayName || undefined,
        mimeType: file.mimeType,
        fileType: file.fileType as any,
        size: Number(file.size), // Convert BigInt to Number for JSON serialization
        filePath: file.filePath,
        url: file.url || undefined,
        dimensions: file.dimensions ? JSON.parse(file.dimensions) : undefined,
        duration: file.duration || undefined,
        thumbnail: file.thumbnail || undefined,
        metadata: file.metadata ? JSON.parse(file.metadata) : undefined,
        createdAt: file.createdAt,
        updatedAt: file.updatedAt,
      };
    } catch (error) {
      logger.error('Failed to get file:', error);
      throw error;
    }
  }

  /**
   * Get user's files
   */
  static async getUserFiles(
    userId: string,
    options?: {
      fileType?: 'image' | 'video' | 'audio' | 'document' | 'other';
      limit?: number;
      offset?: number;
    }
  ): Promise<UploadedFileData[]> {
    try {
      const files = await prisma.uploadedFile.findMany({
        where: {
          userId,
          status: 'active',
          ...(options?.fileType && { fileType: options.fileType }),
        },
        orderBy: { createdAt: 'desc' },
        take: options?.limit || 100,
        skip: options?.offset || 0,
      });

      return files.map(file => ({
        id: file.id,
        userId: file.userId,
        originalName: file.originalName,
        storedName: file.storedName,
        displayName: file.displayName || undefined,
        mimeType: file.mimeType,
        fileType: file.fileType as any,
        size: Number(file.size), // Convert BigInt to Number for JSON serialization
        filePath: file.filePath,
        url: file.url || undefined,
        dimensions: file.dimensions ? JSON.parse(file.dimensions) : undefined,
        duration: file.duration || undefined,
        thumbnail: file.thumbnail || undefined,
        metadata: file.metadata ? JSON.parse(file.metadata) : undefined,
        createdAt: file.createdAt,
        updatedAt: file.updatedAt,
      }));
    } catch (error) {
      logger.error('Failed to get user files:', error);
      throw error;
    }
  }

  /**
   * Delete file (soft delete)
   */
  static async deleteFile(fileId: string, userId: string): Promise<boolean> {
    try {
      const file = await prisma.uploadedFile.findFirst({
        where: {
          id: fileId,
          userId,
          status: 'active',
        },
      });

      if (!file) {
        throw new Error('File not found');
      }

      // Soft delete (mark as deleted)
      await prisma.uploadedFile.update({
        where: { id: fileId },
        data: { status: 'deleted' },
      });

      // Optionally delete file from disk
      if (existsSync(file.filePath)) {
        const fs = await import('fs');
        await fs.promises.unlink(file.filePath).catch((err) => {
          logger.warn(`Failed to delete file from disk: ${file.filePath}`, err);
        });
      }

      logger.info(`File deleted: ${file.originalName} (${fileId})`);
      return true;
    } catch (error) {
      logger.error('Failed to delete file:', error);
      throw error;
    }
  }

  /**
   * Get file stream for download
   */
  static async getFileStream(fileId: string, userId?: string): Promise<NodeJS.ReadableStream | null> {
    try {
      const file = await this.getFile(fileId, userId);

      if (!file || !existsSync(file.filePath)) {
        return null;
      }

      // Update last accessed timestamp
      await prisma.uploadedFile.update({
        where: { id: fileId },
        data: { lastAccessedAt: new Date() },
      }).catch(() => {
        // Ignore errors updating timestamp
      });

      return createReadStream(file.filePath);
    } catch (error) {
      logger.error('Failed to get file stream:', error);
      return null;
    }
  }
}

