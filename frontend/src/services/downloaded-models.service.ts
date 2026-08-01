import { api } from '@/lib/axios';

export interface DownloadedModel {
  id: string;
  userId: string;
  modelId: string;
  modelName: string;
  modelType: string;
  provider: string;
  task: string;
  size: number;
  localPath: string;
  fileName: string;
  status: 'downloading' | 'downloaded' | 'active' | 'error';
  isSystemModel: boolean;
  metadata: any;
  lastUsedAt: Date | null;
  usageCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface StorageStats {
  totalModels: number;
  totalSize: number;
  systemModels: number;
  userModels: number;
  activeModels: number;
}

class DownloadedModelsServiceClass {
  /**
   * Get all downloaded models for the current user
   */
  async getDownloadedModels(): Promise<DownloadedModel[]> {
    try {
      const response = await api.get('/api/downloaded-models');
      return response.data.data || response.data;
    } catch (error) {
      console.error('[DownloadedModelsService] Failed to fetch models:', error);
      throw error;
    }
  }

  /**
   * Get a specific downloaded model
   */
  async getDownloadedModel(modelId: string): Promise<DownloadedModel> {
    try {
      const response = await api.get(`/api/downloaded-models/${encodeURIComponent(modelId)}`);
      return response.data.data || response.data;
    } catch (error) {
      console.error('[DownloadedModelsService] Failed to fetch model:', error);
      throw error;
    }
  }

  /**
   * Get storage statistics
   */
  async getStorageStats(): Promise<StorageStats> {
    try {
      const response = await api.get('/api/downloaded-models/stats');
      return response.data.data || response.data;
    } catch (error) {
      console.error('[DownloadedModelsService] Failed to fetch stats:', error);
      throw error;
    }
  }

  /**
   * Delete a downloaded model
   */
  async deleteDownloadedModel(modelId: string): Promise<void> {
    try {
      await api.delete(`/api/downloaded-models/${encodeURIComponent(modelId)}`);
    } catch (error) {
      console.error('[DownloadedModelsService] Failed to delete model:', error);
      throw error;
    }
  }

  /**
   * Format bytes to human-readable string
   */
  formatBytes(bytes: number): string {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${(bytes / Math.pow(k, i)).toFixed(2)} ${sizes[i]}`;
  }
}

export const DownloadedModelsService = new DownloadedModelsServiceClass();

