import { api } from '@/lib/axios';

export interface SystemInfo {
  id?: string;
  userId?: string;
  platform: string;
  arch: string;
  hostname: string;
  uptime: number;
  cpu: {
    model: string;
    cores: number;
    speed: number;
    usage: number;
  };
  memory: {
    total: number;
    free: number;
    used: number;
    usage: number;
  };
  storage: {
    total: number;
    free: number;
    used: number;
    usage: number;
  };
  gpu?: {
    model: string;
    memory: number;
    usage: number;
  };
  network: {
    interfaces: Array<{
      name: string;
      address: string;
      type: string;
    }>;
  };
  os: {
    name: string;
    version: string;
    build: string;
  };
  node: {
    version: string;
    platform: string;
  };
  timestamp: string;
}

class SystemService {

  async getSystemInfo(): Promise<SystemInfo> {
    try {
      const response = await api.get('/api/system/info');
      return response.data;
    } catch (error) {
      console.error('Failed to fetch system info:', error);
      throw error;
    }
  }

  async saveSystemInfo(systemInfo: SystemInfo): Promise<SystemInfo> {
    try {
      const response = await api.post('/api/system/info', systemInfo);
      return response.data;
    } catch (error) {
      console.error('Failed to save system info:', error);
      throw error;
    }
  }

  async updateSystemInfo(id: string, systemInfo: Partial<SystemInfo>): Promise<SystemInfo> {
    try {
      const response = await api.put(`/api/system/info/${id}`, systemInfo);
      return response.data;
    } catch (error) {
      console.error('Failed to update system info:', error);
      throw error;
    }
  }

  async deleteSystemInfo(id: string): Promise<void> {
    try {
      await api.delete(`/api/system/info/${id}`);
    } catch (error) {
      console.error('Failed to delete system info:', error);
      throw error;
    }
  }

  async getSystemHistory(): Promise<SystemInfo[]> {
    try {
      const response = await api.get('/api/system/history');
      return response.data;
    } catch (error) {
      console.error('Failed to fetch system history:', error);
      throw error;
    }
  }

  async collectSystemInfo(): Promise<SystemInfo> {
    try {
      const response = await api.post('/api/system/collect');
      return response.data;
    } catch (error) {
      console.error('Failed to collect system info:', error);
      throw error;
    }
  }
}

export const systemService = new SystemService();
