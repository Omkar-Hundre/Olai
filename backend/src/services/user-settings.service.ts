import { prisma } from '../db/client';
import { PasswordUtils } from '../utils/password';
import { EncryptionUtils } from '../utils/encryption';
import { logger } from '../utils/logger';
import { authenticator } from 'otplib';
import * as QRCode from 'qrcode';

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
  backupCodes?: string[];
}

export class UserSettingsService {
  /**
   * Update user profile
   */
  async updateProfile(userId: string, data: {
    firstName?: string;
    lastName?: string;
    username?: string;
    email?: string;
    phone?: string;
  }) {
    try {
      // Check if email or username already exists (if being updated)
      if (data.email) {
        const existingUser = await prisma.user.findFirst({
          where: {
            email: data.email,
            NOT: { id: userId },
          },
        });
        if (existingUser) {
          throw new Error('Email already in use');
        }
      }

      if (data.username) {
        const existingUser = await prisma.user.findFirst({
          where: {
            username: data.username,
            NOT: { id: userId },
          },
        });
        if (existingUser) {
          throw new Error('Username already in use');
        }
      }

      if (data.phone) {
        const existingUser = await prisma.user.findFirst({
          where: {
            phone: data.phone,
            NOT: { id: userId },
          },
        });
        if (existingUser) {
          throw new Error('Phone number already in use');
        }
      }

      const user = await prisma.user.update({
        where: { id: userId },
        data,
        select: {
          id: true,
          email: true,
          phone: true,
          firstName: true,
          lastName: true,
          username: true,
          avatar: true,
          createdAt: true,
        },
      });

      logger.info('User profile updated', { userId });
      return user;
    } catch (error: any) {
      logger.error('Update profile failed', error);
      throw error;
    }
  }

  /**
   * Change user password
   */
  async changePassword(userId: string, currentPassword: string, newPassword: string) {
    try {
      // Get user with password
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, password: true },
      });

      if (!user) {
        throw new Error('User not found');
      }

      // Verify current password
      const isValid = await PasswordUtils.compare(currentPassword, user.password);
      if (!isValid) {
        throw new Error('Current password is incorrect');
      }

      // Validate new password
      if (newPassword.length < 8) {
        throw new Error('New password must be at least 8 characters long');
      }

      // Hash new password
      const hashedPassword = await PasswordUtils.hash(newPassword);

      // Update password
      await prisma.user.update({
        where: { id: userId },
        data: { password: hashedPassword },
      });

      logger.info('Password changed successfully', { userId });
      return { success: true, message: 'Password changed successfully' };
    } catch (error: any) {
      logger.error('Change password failed', error);
      throw error;
    }
  }

  /**
   * Get notification settings
   */
  async getNotificationSettings(userId: string): Promise<NotificationSettings> {
    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { notificationSettings: true },
      });

      if (!user) {
        throw new Error('User not found');
      }

      // Parse JSON settings or return defaults
      if (user.notificationSettings) {
        try {
          return JSON.parse(user.notificationSettings);
        } catch (parseError) {
          logger.error('Failed to parse notification settings', parseError);
        }
      }

      // Return default settings
      return {
        modelDownloads: true,
        modelUpdates: true,
        systemAlerts: true,
        activityUpdates: false,
      };
    } catch (error: any) {
      logger.error('Get notification settings failed', error);
      throw error;
    }
  }

  /**
   * Update notification settings
   */
  async updateNotificationSettings(userId: string, settings: NotificationSettings) {
    try {
      // Get current settings and merge with new ones
      const currentSettings = await this.getNotificationSettings(userId);
      const updatedSettings = { ...currentSettings, ...settings };

      // Store as JSON string
      await prisma.user.update({
        where: { id: userId },
        data: {
          notificationSettings: JSON.stringify(updatedSettings),
        },
      });

      logger.info('Notification settings updated', { userId, settings: updatedSettings });

      return {
        success: true,
        message: 'Notification settings updated successfully',
        settings: updatedSettings,
      };
    } catch (error: any) {
      logger.error('Update notification settings failed', error);
      throw error;
    }
  }

  /**
   * Get security settings
   */
  async getSecuritySettings(userId: string): Promise<SecuritySettings> {
    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { twoFactorEnabled: true },
      });

      if (!user) {
        throw new Error('User not found');
      }

      return {
        twoFactorEnabled: user.twoFactorEnabled,
      };
    } catch (error: any) {
      logger.error('Get security settings failed', error);
      throw error;
    }
  }

  /**
   * Update security settings
   */
  async updateSecuritySettings(userId: string, settings: SecuritySettings) {
    try {
      await prisma.user.update({
        where: { id: userId },
        data: {
          twoFactorEnabled: settings.twoFactorEnabled,
        },
      });

      logger.info('Security settings updated', { userId, settings });

      return {
        success: true,
        message: 'Security settings updated successfully',
        settings,
      };
    } catch (error: any) {
      logger.error('Update security settings failed', error);
      throw error;
    }
  }

  /**
   * Setup Two-Factor Authentication
   * Generates a secret and QR code for the user
   */
  async setupTwoFactor(userId: string, userEmail: string): Promise<TwoFactorSetup> {
    try {
      // Generate a secret for the user
      const secret = authenticator.generateSecret();

      // Create the OTP auth URL for QR code
      const otpauthUrl = authenticator.keyuri(userEmail, 'OLAI', secret);

      // Generate QR code as data URL
      const qrCode = await QRCode.toDataURL(otpauthUrl);

      // Encrypt and store the secret (but don't enable 2FA yet)
      const encryptedSecret = EncryptionUtils.encrypt(secret);

      await prisma.user.update({
        where: { id: userId },
        data: {
          twoFactorSecret: encryptedSecret,
          twoFactorEnabled: false, // User needs to verify first
        },
      });

      logger.info('2FA setup initiated', { userId });

      return {
        secret,
        qrCode,
      };
    } catch (error: any) {
      logger.error('Setup 2FA failed', error);
      throw error;
    }
  }

  /**
   * Verify and enable Two-Factor Authentication
   * User must provide a valid TOTP code to enable 2FA
   */
  async verifyAndEnableTwoFactor(userId: string, token: string): Promise<{ success: boolean; message: string }> {
    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { twoFactorSecret: true },
      });

      if (!user || !user.twoFactorSecret) {
        throw new Error('2FA not set up. Please set up 2FA first.');
      }

      // Decrypt the secret
      const secret = EncryptionUtils.decrypt(user.twoFactorSecret);

      // Verify the token
      const isValid = authenticator.verify({ token, secret });

      if (!isValid) {
        throw new Error('Invalid verification code. Please try again.');
      }

      // Enable 2FA
      await prisma.user.update({
        where: { id: userId },
        data: {
          twoFactorEnabled: true,
        },
      });

      logger.info('2FA enabled successfully', { userId });

      return {
        success: true,
        message: '2FA enabled successfully',
      };
    } catch (error: any) {
      logger.error('Verify and enable 2FA failed', error);
      throw error;
    }
  }

  /**
   * Disable Two-Factor Authentication
   * User must provide current password and valid TOTP code
   */
  async disableTwoFactor(userId: string, password: string, token: string): Promise<{ success: boolean; message: string }> {
    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { password: true, twoFactorSecret: true, twoFactorEnabled: true },
      });

      if (!user) {
        throw new Error('User not found');
      }

      // Verify password
      const isPasswordValid = await PasswordUtils.compare(password, user.password);
      if (!isPasswordValid) {
        throw new Error('Invalid password');
      }

      // If 2FA is enabled, verify the token
      if (user.twoFactorEnabled && user.twoFactorSecret) {
        const secret = EncryptionUtils.decrypt(user.twoFactorSecret);
        const isValid = authenticator.verify({ token, secret });

        if (!isValid) {
          throw new Error('Invalid verification code');
        }
      }

      // Disable 2FA and remove secret
      await prisma.user.update({
        where: { id: userId },
        data: {
          twoFactorEnabled: false,
          twoFactorSecret: null,
        },
      });

      logger.info('2FA disabled successfully', { userId });

      return {
        success: true,
        message: '2FA disabled successfully',
      };
    } catch (error: any) {
      logger.error('Disable 2FA failed', error);
      throw error;
    }
  }

  /**
   * Verify TOTP token for login
   */
  async verifyTwoFactorToken(userId: string, token: string): Promise<boolean> {
    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { twoFactorSecret: true, twoFactorEnabled: true },
      });

      if (!user || !user.twoFactorEnabled || !user.twoFactorSecret) {
        return false;
      }

      const secret = EncryptionUtils.decrypt(user.twoFactorSecret);
      return authenticator.verify({ token, secret });
    } catch (error: any) {
      logger.error('Verify 2FA token failed', error);
      return false;
    }
  }
}

export const userSettingsService = new UserSettingsService();

