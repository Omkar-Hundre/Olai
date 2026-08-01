/**
 * File Storage Service
 * Handles saving, retrieving, and managing files saved by File Writer nodes
 */

import { prisma } from '../db/client';

export interface SaveFileData {
  nodeId: string;
  filename: string;
  displayName?: string;
  content: string;
  format?: string;
  encoding?: string;
  metadata?: Record<string, any>;
  mode?: 'overwrite' | 'append' | 'increment'; // Write mode
}

export interface FileStorageRecord {
  id: string;
  nodeId: string;
  filename: string;
  displayName: string | null;
  content: string;
  format: string;
  encoding: string;
  size: bigint;
  metadata: string | null;
  status: string;
  createdAt: Date;
  updatedAt: Date;
  lastAccessedAt: Date | null;
}

export class FileStorageService {
  /**
   * Find existing file by filename and nodeId
   */
  static async findFileByFilename(
    userId: string,
    nodeId: string,
    filename: string
  ): Promise<FileStorageRecord | null> {
    const file = await prisma.fileStorage.findFirst({
      where: {
        userId,
        nodeId,
        filename,
        status: 'active',
      },
      orderBy: {
        createdAt: 'desc', // Get the most recent file with this name
      },
    });

    return file as any;
  }

  /**
   * Get next available increment number for a filename pattern
   */
  static async getNextIncrementNumber(
    userId: string,
    nodeId: string,
    baseFilename: string
  ): Promise<number> {
    // Extract base name and extension
    const nameParts = baseFilename.split('.');
    const ext = nameParts.pop() || 'txt';
    const baseName = nameParts.join('.');

    // Escape special regex characters in baseName and extension
    const escapeRegex = (str: string) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const escapedBaseName = escapeRegex(baseName);
    const escapedExt = escapeRegex(ext);

    // Create regex pattern to match: baseName-N.ext
    const incrementPattern = new RegExp(`^${escapedBaseName}-(\\d+)\\.${escapedExt}$`);

    // Get all files for this node
    const allFiles = await prisma.fileStorage.findMany({
      where: {
        userId,
        nodeId,
        status: 'active',
      },
    });

    // Extract numbers from filenames that match the increment pattern
    const numbers: number[] = [];
    for (const file of allFiles) {
      const match = file.filename.match(incrementPattern);
      if (match) {
        numbers.push(parseInt(match[1], 10));
      }
    }

    // Also check if baseName.ext exists (base file without increment)
    const baseFile = await this.findFileByFilename(userId, nodeId, baseFilename);
    const hasBaseFile = !!baseFile;

    // Return next available number
    if (numbers.length === 0) {
      // No increment files exist yet
      return 1; // First increment
    }

    const maxNumber = Math.max(...numbers);
    return maxNumber + 1;
  }

  /**
   * Save a file to the database
   */
  static async saveFile(userId: string, data: SaveFileData): Promise<FileStorageRecord> {
    const format = data.format || 'text/plain';
    const encoding = data.encoding || 'utf8';
    const mode = data.mode || 'overwrite';

    let finalFilename = data.filename;
    let finalContent = data.content;
    let file: FileStorageRecord;

    // Handle different modes
    if (mode === 'overwrite') {
      // Find existing file and update it, or create new if not exists
      const existingFile = await this.findFileByFilename(userId, data.nodeId, finalFilename);
      
      if (existingFile) {
        // Update existing file
        const newSize = BigInt(Buffer.from(finalContent, 'utf8').length);
        const updatedFile = await prisma.fileStorage.update({
          where: { id: existingFile.id },
          data: {
            content: finalContent,
            size: newSize,
            format,
            encoding,
            displayName: data.displayName || finalFilename,
            metadata: data.metadata ? JSON.stringify(data.metadata) : null,
            updatedAt: new Date(),
          },
        });
        file = updatedFile as any;
      } else {
        // Create new file
        const size = BigInt(Buffer.from(finalContent, 'utf8').length);
        const newFile = await prisma.fileStorage.create({
          data: {
            userId,
            nodeId: data.nodeId,
            filename: finalFilename,
            displayName: data.displayName || finalFilename,
            content: finalContent,
            format,
            encoding,
            size,
            metadata: data.metadata ? JSON.stringify(data.metadata) : null,
            status: 'active',
          },
        });
        file = newFile as any;
      }
    } else if (mode === 'append') {
      // Find existing file and append content, or create new if not exists
      const existingFile = await this.findFileByFilename(userId, data.nodeId, finalFilename);
      
      if (existingFile) {
        // Append to existing file
        const appendedContent = existingFile.content + '\n' + finalContent;
        const newSize = BigInt(Buffer.from(appendedContent, 'utf8').length);
        const updatedFile = await prisma.fileStorage.update({
          where: { id: existingFile.id },
          data: {
            content: appendedContent,
            size: newSize,
            format,
            encoding,
            displayName: data.displayName || finalFilename,
            metadata: data.metadata ? JSON.stringify(data.metadata) : null,
            updatedAt: new Date(),
          },
        });
        file = updatedFile as any;
      } else {
        // Create new file (first write, no append needed)
        const size = BigInt(Buffer.from(finalContent, 'utf8').length);
        const newFile = await prisma.fileStorage.create({
          data: {
            userId,
            nodeId: data.nodeId,
            filename: finalFilename,
            displayName: data.displayName || finalFilename,
            content: finalContent,
            format,
            encoding,
            size,
            metadata: data.metadata ? JSON.stringify(data.metadata) : null,
            status: 'active',
          },
        });
        file = newFile as any;
      }
    } else if (mode === 'increment') {
      // Generate incremented filename
      const incrementNumber = await this.getNextIncrementNumber(userId, data.nodeId, finalFilename);
      const nameParts = finalFilename.split('.');
      const ext = nameParts.pop() || 'txt';
      const baseName = nameParts.join('.');
      finalFilename = `${baseName}-${incrementNumber}.${ext}`;

      // Create new file with incremented name
      const size = BigInt(Buffer.from(finalContent, 'utf8').length);
      const newFile = await prisma.fileStorage.create({
        data: {
          userId,
          nodeId: data.nodeId,
          filename: finalFilename,
          displayName: data.displayName || finalFilename,
          content: finalContent,
          format,
          encoding,
          size,
          metadata: data.metadata ? JSON.stringify(data.metadata) : null,
          status: 'active',
        },
      });
      file = newFile as any;
    } else {
      // Default: create new file (shouldn't happen, but fallback)
      const size = BigInt(Buffer.from(finalContent, 'utf8').length);
      const newFile = await prisma.fileStorage.create({
        data: {
          userId,
          nodeId: data.nodeId,
          filename: finalFilename,
          displayName: data.displayName || finalFilename,
          content: finalContent,
          format,
          encoding,
          size,
          metadata: data.metadata ? JSON.stringify(data.metadata) : null,
          status: 'active',
        },
      });
      file = newFile as any;
    }

    return file;
  }

  /**
   * Get a file by ID
   */
  static async getFile(userId: string, fileId: string): Promise<FileStorageRecord | null> {
    const file = await prisma.fileStorage.findFirst({
      where: {
        id: fileId,
        userId,
        status: 'active',
      },
    });

    if (file) {
      // Update last accessed timestamp
      await prisma.fileStorage.update({
        where: { id: fileId },
        data: { lastAccessedAt: new Date() },
      });
    }

    return file as any;
  }

  /**
   * Get all files for a specific node
   */
  static async getFilesByNode(userId: string, nodeId: string): Promise<FileStorageRecord[]> {
    const files = await prisma.fileStorage.findMany({
      where: {
        userId,
        nodeId,
        status: 'active',
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    return files as any;
  }

  /**
   * Get all files for a user
   */
  static async getAllFiles(userId: string): Promise<FileStorageRecord[]> {
    const files = await prisma.fileStorage.findMany({
      where: {
        userId,
        status: 'active',
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    return files as any;
  }

  /**
   * Delete a file (soft delete)
   */
  static async deleteFile(userId: string, fileId: string): Promise<boolean> {
    try {
      await prisma.fileStorage.updateMany({
        where: {
          id: fileId,
          userId,
        },
        data: {
          status: 'deleted',
        },
      });
      return true;
    } catch (error) {
      console.error('Error deleting file:', error);
      return false;
    }
  }

  /**
   * Delete all files for a node
   */
  static async deleteFilesByNode(userId: string, nodeId: string): Promise<number> {
    try {
      const result = await prisma.fileStorage.updateMany({
        where: {
          userId,
          nodeId,
          status: 'active',
        },
        data: {
          status: 'deleted',
        },
      });
      return result.count;
    } catch (error) {
      console.error('Error deleting files by node:', error);
      return 0;
    }
  }

  /**
   * Update file metadata
   */
  static async updateFile(
    userId: string,
    fileId: string,
    updates: Partial<SaveFileData>
  ): Promise<FileStorageRecord | null> {
    try {
      const updateData: any = {};
      
      if (updates.filename) updateData.filename = updates.filename;
      if (updates.displayName !== undefined) updateData.displayName = updates.displayName;
      if (updates.content) {
        updateData.content = updates.content;
        updateData.size = BigInt(Buffer.from(updates.content, 'utf8').length);
      }
      if (updates.format) updateData.format = updates.format;
      if (updates.encoding) updateData.encoding = updates.encoding;
      if (updates.metadata) updateData.metadata = JSON.stringify(updates.metadata);

      const file = await prisma.fileStorage.updateMany({
        where: {
          id: fileId,
          userId,
        },
        data: updateData,
      });

      if (file.count > 0) {
        return await this.getFile(userId, fileId);
      }
      return null;
    } catch (error) {
      console.error('Error updating file:', error);
      return null;
    }
  }
}

