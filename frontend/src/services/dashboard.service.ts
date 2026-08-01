import { api } from '@/lib/axios';

export class DashboardService {
  static async getAllDashboardData() {
    try {
      const [
        overview,
        models,
        activity,
        healthMetrics,
        templates,
        systemStatus,
        recentProjects,
      ] = await Promise.all([
        this.getOverview(),
        this.getModels(),
        this.getActivity(),
        this.getHealthMetrics(),
        this.getTemplates(),
        this.getSystemStatus(),
        this.getRecentProjects(),
      ]);

      return {
        overview,
        models,
        activity,
        healthMetrics,
        templates,
        systemStatus,
        recentProjects,
      };
    } catch (error) {
      console.error('Failed to load dashboard data:', error);
      throw error;
    }
  }

  static async getOverview() {
    const response = await api.get('/api/dashboard/overview');
    return response.data.data;
  }

  static async getModels() {
    const response = await api.get('/api/dashboard/models');
    return response.data.data;
  }

  static async getActivity() {
    const response = await api.get('/api/dashboard/activity');
    return response.data.data;
  }

  static async getHealthMetrics() {
    const response = await api.get('/api/dashboard/health-metrics');
    return response.data.data;
  }

  static async getTemplates() {
    const response = await api.get('/api/dashboard/templates');
    return response.data.data;
  }

  static async getRecentProjects() {
    const response = await api.get('/api/dashboard/recent-projects');
    return response.data.data;
  }

  static async getSystemStatus() {
    const response = await api.get('/api/dashboard/system-status');
    return response.data.data;
  }
}
