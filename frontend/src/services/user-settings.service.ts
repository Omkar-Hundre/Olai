import { api } from '@/lib/axios';

export interface NotificationSettings {
  modelDownloads?: boolean;
  modelUpdates?: boolean;
  systemAlerts?: boolean;
  activityUpdates?: boolean;
}

export interface SecuritySettings {
  twoFactorEnabled?: boolean;
}

export interface TwoFactorSetup {
  secret: string;
  qrCode: string;
}

export interface ProfileUpdateData {
  firstName?: string;
  lastName?: string;
  username?: string;
  email?: string;
  phone?: string;
}

export interface ChangePasswordData {
  currentPassword: string;
  newPassword: string;
}

export class UserSettingsService {
  /**
   * Update user profile
   */
  static async updateProfile(data: ProfileUpdateData) {
    try {
      const response = await api.patch('/api/user-settings/profile', data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data || { message: 'Failed to update profile' };
    }
  }

  /**
   * Change password
   */
  static async changePassword(data: ChangePasswordData) {
    try {
      const response = await api.post('/api/user-settings/password', data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data || { message: 'Failed to change password' };
    }
  }

  /**
   * Get notification settings
   */
  static async getNotificationSettings(): Promise<NotificationSettings> {
    try {
      const response = await api.get('/api/user-settings/notifications');
      return response.data.data;
    } catch (error: any) {
      throw error.response?.data || { message: 'Failed to get notification settings' };
    }
  }

  /**
   * Update notification settings
   */
  static async updateNotificationSettings(settings: NotificationSettings) {
    try {
      const response = await api.patch('/api/user-settings/notifications', settings);
      return response.data;
    } catch (error: any) {
      throw error.response?.data || { message: 'Failed to update notification settings' };
    }
  }

  /**
   * Get security settings
   */
  static async getSecuritySettings(): Promise<SecuritySettings> {
    try {
      const response = await api.get('/api/user-settings/security');
      return response.data.data;
    } catch (error: any) {
      throw error.response?.data || { message: 'Failed to get security settings' };
    }
  }

  /**
   * Update security settings
   */
  static async updateSecuritySettings(settings: SecuritySettings) {
    try {
      const response = await api.patch('/api/user-settings/security', settings);
      return response.data;
    } catch (error: any) {
      throw error.response?.data || { message: 'Failed to update security settings' };
    }
  }

  /**
   * Setup Two-Factor Authentication
   */
  static async setupTwoFactor(): Promise<TwoFactorSetup> {
    try {
      const response = await api.post('/api/user-settings/2fa/setup');
      return response.data.data;
    } catch (error: any) {
      throw error.response?.data || { message: 'Failed to setup 2FA' };
    }
  }

  /**
   * Verify and enable Two-Factor Authentication
   */
  static async verifyTwoFactor(token: string) {
    try {
      const response = await api.post('/api/user-settings/2fa/verify', { token });
      return response.data;
    } catch (error: any) {
      throw error.response?.data || { message: 'Failed to verify 2FA' };
    }
  }

  /**
   * Disable Two-Factor Authentication
   */
  static async disableTwoFactor(password: string, token: string) {
    try {
      const response = await api.post('/api/user-settings/2fa/disable', { password, token });
      return response.data;
    } catch (error: any) {
      throw error.response?.data || { message: 'Failed to disable 2FA' };
    }
  }
}

