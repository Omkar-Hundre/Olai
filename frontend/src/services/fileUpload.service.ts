/**
 * File Upload Service
 * Handles file uploads, validation, and media processing
 */

import { api } from '@/lib/axios';
import { API_CONFIG } from '@/config/api';

export interface MediaFile {
  id: string;
  name: string;
  type: 'image' | 'audio' | 'video' | 'document' | 'other';
  url: string;
  size: number;
  mimeType: string;
  thumbnail?: string;
  duration?: number;
  dimensions?: { width: number; height: number };
  file?: File;
  // Backend storage fields
  serverId?: string; // ID from backend database
  serverUrl?: string; // URL from backend
  filePath?: string; // Path on server
  uploadedAt?: Date; // When uploaded to server
}

export interface UploadConfig {
  maxFileSize: number; // in bytes
  allowedTypes?: string[]; // if undefined or contains "*/*" or "any", allow all
  maxFiles: number;
  generateThumbnail: boolean;
  compressImages: boolean;
  quality: number; // 0-1 for image compression
  uploadToBackend?: boolean; // Whether to upload to backend (default: true)
}

export class FileUploadService {
  static getDefaultConfig(): UploadConfig {
    return {
      maxFileSize: 50 * 1024 * 1024, // 50MB
      allowedTypes: [
        // Images
        'image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml',
        // Audio
        'audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/mp4', 'audio/aac',
        // Video
        'video/mp4', 'video/webm', 'video/ogg', 'video/avi', 'video/mov',
        // Documents
        'application/pdf', 'text/plain', 'application/json', 'text/csv',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      ],
      maxFiles: 10,
      generateThumbnail: true,
      compressImages: true,
      quality: 0.8,
    };
  }

  static async uploadFiles(files: FileList | File[] | any[], config: UploadConfig = this.getDefaultConfig()): Promise<MediaFile[]> {
    const results: MediaFile[] = [];
    const filesToProcess: File[] = [];

    // ─── Phase 1: Identify New vs Existing Files ───────────────────
    if (files instanceof FileList) {
      filesToProcess.push(...Array.from(files));
    } else if (Array.isArray(files)) {
      for (const item of files) {
        if (item instanceof File) {
          filesToProcess.push(item);
        } else if (item.url || item.filePath || item.serverId) {
          // It's already an uploaded/server-side file, pass it through
          // EXCEPT if it's a blob URL and we don't have a filePath - then it needs processing if we have the file
          if (item.url?.startsWith('blob:') && !item.filePath && (item.file || item.File)) {
            filesToProcess.push(item.file || item.File);
          } else {
            results.push(item as MediaFile);
          }
        } else if (item.file && item.file instanceof File) {
          filesToProcess.push(item.file);
        } else if (item.File && item.File instanceof File) {
          filesToProcess.push(item.File);
        } else if (item.name && item.size !== undefined && item.type) {
          // File-like object but not instance of File (serialised state)
          // Since we can't easily turn it back into a File for browser processing without the actual blob,
          // we treat it as an existing metadata object if it has a URL.
          if (item.url) {
            if (item.url.startsWith('blob:') && !item.filePath) {
              console.warn('Persistent storage lost for blob-only file (likely after refresh):', item.name);
            }
            results.push(item as MediaFile);
          } else {
            console.warn('File-like object detected without URL, ignoring:', item);
          }
        } else {
          // Silently ignore or log instead of throwing to prevent workflow crashes
          console.warn('Ignoring invalid file object in batch upload:', item);
        }
      }
    }

    // ─── Phase 2: Validate & Process New Files ───────────────────────
    if (filesToProcess.length > 0) {
      const validation = this.validateFiles(filesToProcess, config);
      if (!validation.isValid) {
        throw new Error(`Validation failed: ${validation.errors.join(', ')}`);
      }

      for (const item of filesToProcess) {
        try {
          // If it was pushed from the sync logic, it might be an item with an existing ID
          const existingItem = Array.isArray(files) ? files.find(f => (f.file === item || f.File === item)) : null;
          const mediaFile = await this.processFile(item, config, existingItem?.id);
          results.push(mediaFile);
        } catch (error) {
          console.error(`Failed to process file ${item.name || 'unknown'}:`, error);
          throw new Error(`Failed to process file ${item.name || 'unknown'}: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
      }
    }

    return results;
  }

  static async processFile(file: File, config: UploadConfig, existingId?: string): Promise<MediaFile> {
    // Verify file is valid
    if (!(file instanceof File)) {
      throw new Error('Invalid file object: must be an instance of File');
    }

    const id = existingId || this.generateId();
    const type = this.detectFileType(file);

    // Create object URL for immediate use
    let url: string;
    try {
      url = URL.createObjectURL(file);
    } catch (error) {
      throw new Error(`Failed to create object URL: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }

    const mediaFile: MediaFile = {
      id,
      name: file.name,
      type,
      url,
      size: file.size,
      mimeType: file.type,
      file,
    };

    // Upload to backend if enabled (default: true)
    const uploadToBackend = config.uploadToBackend !== false;

    if (uploadToBackend) {
      try {
        // 🚀 CRITICAL FIX: Always await upload to backend.
        // Background uploads were causing downstream nodes to trigger before filePath was set.
        await this.uploadFileToBackend(file, mediaFile, config);
      } catch (error) {
        console.warn('Failed to upload file to backend:', error);
        // Continue with local processing even if backend upload fails
      }
    }

    // For large files (> 50MB), skip expensive operations or make them optional
    const isLargeFile = file.size > 50 * 1024 * 1024; // 50MB

    // Generate thumbnail for images and videos (skip for large files to avoid blocking)
    if (config.generateThumbnail && (type === 'image' || type === 'video')) {
      if (isLargeFile && type === 'video') {
        // Skip thumbnail for large videos to avoid blocking
        console.log(`Skipping thumbnail generation for large video: ${file.name}`);
      } else {
        try {
          // Set timeout for thumbnail generation (max 10 seconds)
          mediaFile.thumbnail = await Promise.race([
            this.generateThumbnail(file, type),
            new Promise<string>((_, reject) =>
              setTimeout(() => reject(new Error('Thumbnail generation timeout')), 10000)
            )
          ]).catch((error) => {
            console.warn('Failed to generate thumbnail:', error);
            return undefined;
          });
        } catch (error) {
          console.warn('Failed to generate thumbnail:', error);
        }
      }
    }

    // Get dimensions for images and videos (skip for large files)
    if ((type === 'image' || type === 'video') && !isLargeFile) {
      try {
        // Set timeout for dimensions (max 5 seconds)
        mediaFile.dimensions = await Promise.race([
          this.getDimensions(file, type),
          new Promise<{ width: number; height: number }>((_, reject) =>
            setTimeout(() => reject(new Error('Dimensions extraction timeout')), 5000)
          )
        ]).catch((error) => {
          console.warn('Failed to get dimensions:', error);
          return undefined;
        });
      } catch (error) {
        console.warn('Failed to get dimensions:', error);
      }
    }

    // Get duration for audio and video (skip for large files)
    if ((type === 'audio' || type === 'video') && !isLargeFile) {
      try {
        // Set timeout for duration (max 5 seconds)
        mediaFile.duration = await Promise.race([
          this.getDuration(file),
          new Promise<number>((_, reject) =>
            setTimeout(() => reject(new Error('Duration extraction timeout')), 5000)
          )
        ]).catch((error) => {
          console.warn('Failed to get duration:', error);
          return undefined;
        });
      } catch (error) {
        console.warn('Failed to get duration:', error);
      }
    }

    return mediaFile;
  }

  static validateFiles(files: File[], config: UploadConfig): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (files.length > config.maxFiles) {
      errors.push(`Too many files. Maximum allowed: ${config.maxFiles}`);
    }

    const allowed = config.allowedTypes;
    const allowAll = !allowed || allowed.length === 0 || allowed.includes('*/*') || allowed.includes('any');

    const matchesAllowed = (mime: string): boolean => {
      if (allowAll) return true;
      // Support wildcards like image/*, audio/*, video/*, text/*, application/*
      for (const pattern of allowed!) {
        if (pattern.includes('/*')) {
          const prefix = pattern.split('/*')[0];
          if (mime.startsWith(prefix + '/')) return true;
        } else if (mime === pattern) {
          return true;
        }
      }
      return false;
    };

    for (const file of files) {
      // Check file size
      if (file.size > config.maxFileSize) {
        errors.push(`File ${file.name} is too large. Maximum size: ${this.formatFileSize(config.maxFileSize)}`);
      }

      // Check file type
      if (!matchesAllowed(file.type)) {
        // Allow if we can infer category match (back-compat with category inputs)
        const t = file.type;
        const inferredOk = allowAll
          || t.startsWith('image/')
          || t.startsWith('audio/')
          || t.startsWith('video/')
          || t.startsWith('text/')
          || t.startsWith('application/');
        if (!inferredOk) {
          errors.push(`File ${file.name} has unsupported type: ${file.type}`);
        }
      }
    }

    return {
      isValid: errors.length === 0,
      errors,
    };
  }

  static detectFileType(file: File): MediaFile['type'] {
    const mimeType = file.type.toLowerCase();

    if (mimeType.startsWith('image/')) return 'image';
    if (mimeType.startsWith('audio/')) return 'audio';
    if (mimeType.startsWith('video/')) return 'video';
    if (mimeType.includes('pdf') || mimeType.includes('document') || mimeType.includes('text/')) return 'document';

    return 'other';
  }

  static async generateThumbnail(file: File, type: 'image' | 'video'): Promise<string> {
    return new Promise((resolve, reject) => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      const video = document.createElement('video');
      const img = new Image();

      const handleLoad = () => {
        // Set canvas dimensions (max 200x200)
        const maxSize = 200;
        let { width, height } = type === 'image' ? img : video;

        if (width > height) {
          height = (height * maxSize) / width;
          width = maxSize;
        } else {
          width = (width * maxSize) / height;
          height = maxSize;
        }

        canvas.width = width;
        canvas.height = height;

        // Draw and convert to data URL
        if (type === 'image') {
          ctx?.drawImage(img, 0, 0, width, height);
        } else {
          ctx?.drawImage(video, 0, 0, width, height);
        }

        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };

      const handleError = () => {
        reject(new Error('Failed to generate thumbnail'));
      };

      if (type === 'image') {
        img.onload = handleLoad;
        img.onerror = handleError;
        img.src = URL.createObjectURL(file);
      } else {
        video.onloadedmetadata = handleLoad;
        video.onerror = handleError;
        video.src = URL.createObjectURL(file);
        video.load();
      }
    });
  }

  static async getDimensions(file: File, type: 'image' | 'video'): Promise<{ width: number; height: number }> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const video = document.createElement('video');

      const handleLoad = () => {
        const dimensions = type === 'image'
          ? { width: img.naturalWidth, height: img.naturalHeight }
          : { width: video.videoWidth, height: video.videoHeight };
        resolve(dimensions);
      };

      const handleError = () => {
        reject(new Error('Failed to get dimensions'));
      };

      if (type === 'image') {
        img.onload = handleLoad;
        img.onerror = handleError;
        img.src = URL.createObjectURL(file);
      } else {
        video.onloadedmetadata = handleLoad;
        video.onerror = handleError;
        video.src = URL.createObjectURL(file);
        video.load();
      }
    });
  }

  static async getDuration(file: File): Promise<number> {
    return new Promise((resolve, reject) => {
      const audio = new Audio();
      const video = document.createElement('video');

      const handleLoadedMetadata = () => {
        const duration = audio.duration || video.duration;
        resolve(duration);
      };

      const handleError = () => {
        reject(new Error('Failed to get duration'));
      };

      if (file.type.startsWith('audio/')) {
        audio.onloadedmetadata = handleLoadedMetadata;
        audio.onerror = handleError;
        audio.src = URL.createObjectURL(file);
      } else {
        video.onloadedmetadata = handleLoadedMetadata;
        video.onerror = handleError;
        video.src = URL.createObjectURL(file);
        video.load();
      }
    });
  }

  static formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 Bytes';

    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));

    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  static generateId(): string {
    return 'file_' + Math.random().toString(36).substr(2, 9) + '_' + Date.now();
  }

  /**
   * Delete file from backend API
   */
  static async deleteFile(serverId: string): Promise<boolean> {
    try {
      const token = localStorage.getItem('olai_token');
      if (!token) return false;

      const apiBaseUrl = API_CONFIG.BASE_URL;
      const response = await fetch(`${apiBaseUrl}/api/uploaded/${serverId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      return response.ok;
    } catch (error) {
      console.error('Failed to delete file from backend:', error);
      return false;
    }
  }

  /**
   * Delete multiple files from backend API
   */
  static async deleteFiles(serverIds: string[]): Promise<void> {
    await Promise.all(serverIds.filter(id => id).map(id => this.deleteFile(id)));
  }

  /**
   * Upload file to backend API
   */
  static async uploadFileToBackend(
    file: File,
    mediaFile: MediaFile,
    _config: UploadConfig
  ): Promise<void> {
    try {
      const token = localStorage.getItem('olai_token');
      if (!token) {
        console.warn('No auth token found, skipping backend upload');
        return;
      }

      const formData = new FormData();
      formData.append('file', file);

      // Add metadata
      const metadata: any = {};

      if (mediaFile.dimensions) {
        metadata.dimensions = mediaFile.dimensions;
      }

      if (mediaFile.duration) {
        metadata.duration = mediaFile.duration;
      }

      if (mediaFile.thumbnail) {
        metadata.thumbnail = mediaFile.thumbnail;
      }

      if (Object.keys(metadata).length > 0) {
        formData.append('metadata', JSON.stringify(metadata));

        if (metadata.dimensions) {
          formData.append('dimensions', JSON.stringify(metadata.dimensions));
        }

        if (metadata.duration !== undefined) {
          formData.append('duration', metadata.duration.toString());
        }

        if (metadata.thumbnail) {
          formData.append('thumbnail', metadata.thumbnail);
        }
      }

      // Get API base URL
      const apiBaseUrl = API_CONFIG.BASE_URL;

      const response = await fetch(`${apiBaseUrl}/api/upload`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
        body: formData,
      });

      if (!response.ok) {
        const errorText = await response.text().catch(() => 'Unknown error');
        throw new Error(`Backend upload failed: ${response.status} ${errorText}`);
      }

      const result = await response.json();

      if (result.success && result.data) {
        // Update mediaFile with backend data
        (mediaFile as any).serverId = result.data.id;
        (mediaFile as any).serverUrl = result.data.url;
        (mediaFile as any).filePath = result.data.filePath;
        (mediaFile as any).uploadedAt = new Date(result.data.createdAt);

        // Update URL to use backend URL if available
        if (result.data.url) {
          mediaFile.url = result.data.url;
        }
      }
    } catch (error) {
      console.error('Backend upload error:', error);
      throw error;
    }
  }

  static getFileIcon(type: MediaFile['type']): string {
    switch (type) {
      case 'image': return '🖼️';
      case 'audio': return '🎵';
      case 'video': return '🎬';
      case 'document': return '📄';
      default: return '📎';
    }
  }

  static getSupportedInputTypes(task: string): string[] {
    const lowerTask = task.toLowerCase();

    // Google Cloud Storage accepts files for upload operations
    if (lowerTask === 'google-cloud-storage') {
      return ['text', 'file', 'image', 'audio', 'video', 'document'];
    }

    if (lowerTask.includes('image') || lowerTask.includes('vision')) {
      return ['text', 'image'];
    }
    if (lowerTask.includes('audio') || lowerTask.includes('speech')) {
      return ['text', 'audio'];
    }
    if (lowerTask.includes('video')) {
      return ['text', 'image', 'video'];
    }
    if (lowerTask.includes('translation') || lowerTask.includes('text')) {
      return ['text', 'document'];
    }

    return ['text']; // Default to text
  }

  static getSupportedOutputTypes(task: string): string[] {
    const lowerTask = task.toLowerCase();

    if (lowerTask.includes('image') || lowerTask.includes('generate')) {
      return ['image'];
    }
    if (lowerTask.includes('audio') || lowerTask.includes('speech') || lowerTask.includes('tts')) {
      return ['audio'];
    }
    if (lowerTask.includes('video')) {
      return ['video'];
    }
    if (lowerTask.includes('text') || lowerTask.includes('generation')) {
      return ['text'];
    }

    return ['text']; // Default to text
  }

  static async compressImage(file: File, quality: number = 0.8): Promise<File> {
    return new Promise((resolve, reject) => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      const img = new Image();

      img.onload = () => {
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;

        ctx?.drawImage(img, 0, 0);

        canvas.toBlob(
          (blob) => {
            if (blob) {
              const compressedFile = new File([blob], file.name, {
                type: file.type,
                lastModified: Date.now(),
              });
              resolve(compressedFile);
            } else {
              reject(new Error('Failed to compress image'));
            }
          },
          file.type,
          quality
        );
      };

      img.onerror = () => reject(new Error('Failed to load image'));
      img.src = URL.createObjectURL(file);
    });
  }

  static cleanupFile(file: MediaFile): void {
    if (file.url && file.url.startsWith('blob:')) {
      URL.revokeObjectURL(file.url);
    }
    if (file.thumbnail && file.thumbnail.startsWith('blob:')) {
      URL.revokeObjectURL(file.thumbnail);
    }
  }

  static cleanupFiles(files: MediaFile[]): void {
    files.forEach(file => this.cleanupFile(file));
  }

  /**
   * Delete an uploaded file from the backend storage
   */
  static async deleteUploadedFile(fileId: string): Promise<boolean> {
    if (!fileId) {
      return false;
    }

    try {
      await api.delete(`/api/uploaded/${fileId}`);
      return true;
    } catch (error) {
      console.error(`Failed to delete uploaded file ${fileId}:`, error);
      return false;
    }
  }

  /**
   * Delete multiple uploaded files from backend storage
   */
  static async deleteUploadedFiles(fileIds: string[]): Promise<number> {
    if (!Array.isArray(fileIds) || fileIds.length === 0) {
      return 0;
    }

    const uniqueIds = Array.from(new Set(fileIds.filter(Boolean)));
    let deletedCount = 0;

    await Promise.all(
      uniqueIds.map(async (id) => {
        const deleted = await this.deleteUploadedFile(id);
        if (deleted) {
          deletedCount += 1;
        }
      })
    );

    return deletedCount;
  }
}
