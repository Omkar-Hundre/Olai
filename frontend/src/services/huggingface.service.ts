import { api } from '@/lib/axios';

export interface HFModel {
  id: string;
  modelId: string;
  author: string;
  sha: string;
  lastModified: string;
  private: boolean;
  disabled: boolean;
  gated: boolean | string;
  pipeline_tag?: string;
  tags: string[];
  downloads: number;
  likes: number;
  library_name?: string;
  createdAt: string;
  cardData?: {
    language?: string[];
    license?: string;
    datasets?: string[];
    metrics?: string[];
    base_model?: string;
  };
  siblings?: Array<{
    rfilename: string;
    size?: number;
  }>;
  config?: any;
}

export interface ModelCompatibility {
  compatible: boolean;
  score: number;
  reasons: string[];
  requirements: {
    minRAM?: number;
    minVRAM?: number;
    minStorage?: number;
    gpuRequired: boolean;
  };
}

export interface ModelSearchResult extends HFModel {
  compatibility: ModelCompatibility;
  estimatedSize?: number;
}

export interface SearchParams {
  query: string;
  page?: number;
  limit?: number;
  sort?: 'downloads' | 'likes' | 'trending' | 'recent';
  library?: string;
  language?: string;
  license?: string;
}

export interface SearchResponse {
  models: ModelSearchResult[];
  totalCount: number;
  page: number;
  totalPages: number;
  detectedTask?: string;
  systemSpecs: {
    cpu: { cores: number; model: string };
    ram: { total: number; available: number };
    gpu?: { model: string; vram: number };
    storage: { available: number };
  };
}

export interface TaskType {
  id: string;
  name: string;
  description: string;
}

export class HuggingFaceService {
  /**
   * Search models
   */
  static async searchModels(params: SearchParams): Promise<SearchResponse> {
    try {
      const response = await api.get('/api/huggingface/search', { params });
      return response.data;
    } catch (error) {
      console.error('Failed to search models:', error);
      throw error;
    }
  }

  /**
   * Get model details
   */
  static async getModelDetails(modelId: string): Promise<HFModel> {
    try {
      const encodedModelId = encodeURIComponent(modelId);
      const response = await api.get(`/api/huggingface/models/${encodedModelId}`);
      return response.data;
    } catch (error) {
      console.error('Failed to fetch model details:', error);
      throw error;
    }
  }

  /**
   * Get available task types
   */
  static async getTaskTypes(): Promise<TaskType[]> {
    try {
      const response = await api.get('/api/huggingface/tasks');
      return response.data;
    } catch (error) {
      console.error('Failed to fetch task types:', error);
      throw error;
    }
  }

  /**
   * Format bytes to human-readable size
   */
  static formatBytes(bytes: number): string {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${(bytes / Math.pow(k, i)).toFixed(2)} ${sizes[i]}`;
  }

  /**
   * Format number with commas
   */
  static formatNumber(num: number): string {
    return num.toLocaleString();
  }

  /**
   * Get compatibility color
   */
  static getCompatibilityColor(score: number): string {
    if (score >= 80) return 'green';
    if (score >= 50) return 'yellow';
    return 'red';
  }

  /**
   * Get compatibility label
   */
  static getCompatibilityLabel(score: number): string {
    if (score >= 80) return 'Fully Compatible';
    if (score >= 50) return 'Partially Compatible';
    return 'Not Compatible';
  }
}

