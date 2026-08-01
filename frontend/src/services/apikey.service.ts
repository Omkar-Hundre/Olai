import { api } from '@/lib/axios';

export interface APIKey {
  id: string;
  provider: string;
  name: string;
  keyType: string;
  description?: string;
  isActive: boolean;
  lastUsedAt?: string;
  expiresAt?: string;
  createdAt: string;
  updatedAt: string;
  maskedKey: string;
  maskedSecret?: string | null;
  additionalData?: Record<string, any>;
}

export interface CreateAPIKeyData {
  provider: string;
  name: string;
  keyType: string;
  keyValue: string;
  secretValue?: string;
  additionalData?: Record<string, any>;
  description?: string;
  expiresAt?: string;
}

export interface UpdateAPIKeyData {
  name?: string;
  keyValue?: string;
  secretValue?: string;
  additionalData?: Record<string, any>;
  description?: string;
  isActive?: boolean;
  expiresAt?: string;
}

export class APIKeyService {
  /**
   * Create a new API key
   */
  static async createAPIKey(data: CreateAPIKeyData): Promise<APIKey> {
    const response = await api.post('/api/apikeys', data);
    return response.data.data;
  }

  /**
   * Get all API keys
   */
  static async getAPIKeys(provider?: string): Promise<APIKey[]> {
    const params = provider ? { provider } : {};
    const response = await api.get('/api/apikeys', { params });
    return response.data.data;
  }

  /**
   * Get API key by ID
   */
  static async getAPIKeyById(id: string): Promise<APIKey> {
    const response = await api.get(`/api/apikeys/${id}`);
    return response.data.data;
  }

  /**
   * Update API key
   */
  static async updateAPIKey(id: string, data: UpdateAPIKeyData): Promise<APIKey> {
    const response = await api.patch(`/api/apikeys/${id}`, data);
    return response.data.data;
  }

  /**
   * Delete API key
   */
  static async deleteAPIKey(id: string): Promise<void> {
    await api.delete(`/api/apikeys/${id}`);
  }

  /**
   * Get API keys by provider
   */
  static async getAPIKeysByProvider(provider: string): Promise<APIKey[]> {
    const response = await api.get(`/api/apikeys/provider/${provider}`);
    return response.data.data;
  }

  /**
   * Get decrypted API key value
   */
  static async getDecryptedKey(id: string): Promise<{ keyValue: string; secretValue?: string }> {
    const response = await api.get(`/api/apikeys/${id}/decrypt`);
    return {
      keyValue: response.data.data.keyValue,
      secretValue: response.data.data.secretValue || undefined,
    };
  }
}

