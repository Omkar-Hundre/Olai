import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { authMiddleware } from '../middleware/auth.middleware';
import { getAuthenticatedUser } from '../utils/auth';
import { userSettingsService } from '../services/user-settings.service';
import { logger } from '../utils/logger';

// Validation schemas
const updateProfileSchema = z.object({
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  username: z.string().optional(),
  email: z.string().email().optional(),
  phone: z.string().optional(),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters'),
});

const notificationSettingsSchema = z.object({
  modelDownloads: z.boolean().optional(),
  modelUpdates: z.boolean().optional(),
  systemAlerts: z.boolean().optional(),
  activityUpdates: z.boolean().optional(),
});

const securitySettingsSchema = z.object({
  twoFactorEnabled: z.boolean().optional(),
});

const verifyTwoFactorSchema = z.object({
  token: z.string().length(6, 'Verification code must be 6 digits'),
});

const disableTwoFactorSchema = z.object({
  password: z.string().min(1, 'Password is required'),
  token: z.string().length(6, 'Verification code must be 6 digits'),
});

export async function userSettingsRoutes(fastify: FastifyInstance) {
  // All routes require authentication
  fastify.addHook('onRequest', authMiddleware as any);

  // Update profile
  fastify.patch('/profile', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const authenticatedUser = getAuthenticatedUser(request);
      const userId = authenticatedUser.id;
      const body = updateProfileSchema.parse(request.body);

      const user = await userSettingsService.updateProfile(userId, body);

      return reply.send({
        success: true,
        data: { user },
        message: 'Profile updated successfully',
      });
    } catch (error: any) {
      logger.error('Update profile error', error);

      if (error instanceof z.ZodError) {
        return reply.status(400).send({
          success: false,
          error: 'Validation Error',
          message: error.errors[0].message,
        });
      }

      return reply.status(400).send({
        success: false,
        error: 'Update Failed',
        message: error.message,
      });
    }
  });

  // Change password
  fastify.post('/password', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const user = getAuthenticatedUser(request);
      const userId = user.id;
      const body = changePasswordSchema.parse(request.body);

      const result = await userSettingsService.changePassword(
        userId,
        body.currentPassword,
        body.newPassword
      );

      return reply.send({
        success: true,
        message: result.message,
      });
    } catch (error: any) {
      logger.error('Change password error', error);

      if (error instanceof z.ZodError) {
        return reply.status(400).send({
          success: false,
          error: 'Validation Error',
          message: error.errors[0].message,
        });
      }

      return reply.status(400).send({
        success: false,
        error: 'Password Change Failed',
        message: error.message,
      });
    }
  });

  // Get notification settings
  fastify.get('/notifications', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const user = getAuthenticatedUser(request);
      const userId = user.id;
      const settings = await userSettingsService.getNotificationSettings(userId);

      return reply.send({
        success: true,
        data: settings,
      });
    } catch (error: any) {
      logger.error('Get notification settings error', error);

      return reply.status(500).send({
        success: false,
        error: 'Failed to get notification settings',
        message: error.message,
      });
    }
  });

  // Update notification settings
  fastify.patch('/notifications', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const user = getAuthenticatedUser(request);
      const userId = user.id;
      const body = notificationSettingsSchema.parse(request.body);

      const result = await userSettingsService.updateNotificationSettings(userId, body);

      return reply.send({
        success: true,
        data: result.settings,
        message: result.message,
      });
    } catch (error: any) {
      logger.error('Update notification settings error', error);

      if (error instanceof z.ZodError) {
        return reply.status(400).send({
          success: false,
          error: 'Validation Error',
          message: error.errors[0].message,
        });
      }

      return reply.status(400).send({
        success: false,
        error: 'Update Failed',
        message: error.message,
      });
    }
  });

  // Get security settings
  fastify.get('/security', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const user = getAuthenticatedUser(request);
      const userId = user.id;
      const settings = await userSettingsService.getSecuritySettings(userId);

      return reply.send({
        success: true,
        data: settings,
      });
    } catch (error: any) {
      logger.error('Get security settings error', error);

      return reply.status(500).send({
        success: false,
        error: 'Failed to get security settings',
        message: error.message,
      });
    }
  });

  // Update security settings
  fastify.patch('/security', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const user = getAuthenticatedUser(request);
      const userId = user.id;
      const body = securitySettingsSchema.parse(request.body);

      const result = await userSettingsService.updateSecuritySettings(userId, body);

      return reply.send({
        success: true,
        data: result.settings,
        message: result.message,
      });
    } catch (error: any) {
      logger.error('Update security settings error', error);

      if (error instanceof z.ZodError) {
        return reply.status(400).send({
          success: false,
          error: 'Validation Error',
          message: error.errors[0].message,
        });
      }

      return reply.status(400).send({
        success: false,
        error: 'Update Failed',
        message: error.message,
      });
    }
  });

  // Setup Two-Factor Authentication
  fastify.post('/2fa/setup', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const user = getAuthenticatedUser(request);
      const userId = user.id;
      const userEmail = (request.user as any).email;

      const result = await userSettingsService.setupTwoFactor(userId, userEmail);

      return reply.send({
        success: true,
        data: result,
        message: 'Scan the QR code with your authenticator app',
      });
    } catch (error: any) {
      logger.error('Setup 2FA error', error);

      return reply.status(400).send({
        success: false,
        error: 'Setup Failed',
        message: error.message,
      });
    }
  });

  // Verify and enable Two-Factor Authentication
  fastify.post('/2fa/verify', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const user = getAuthenticatedUser(request);
      const userId = user.id;
      const body = verifyTwoFactorSchema.parse(request.body);

      const result = await userSettingsService.verifyAndEnableTwoFactor(userId, body.token);

      return reply.send({
        success: true,
        message: result.message,
      });
    } catch (error: any) {
      logger.error('Verify 2FA error', error);

      if (error instanceof z.ZodError) {
        return reply.status(400).send({
          success: false,
          error: 'Validation Error',
          message: error.errors[0].message,
        });
      }

      return reply.status(400).send({
        success: false,
        error: 'Verification Failed',
        message: error.message,
      });
    }
  });

  // Disable Two-Factor Authentication
  fastify.post('/2fa/disable', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const user = getAuthenticatedUser(request);
      const userId = user.id;
      const body = disableTwoFactorSchema.parse(request.body);

      const result = await userSettingsService.disableTwoFactor(userId, body.password, body.token);

      return reply.send({
        success: true,
        message: result.message,
      });
    } catch (error: any) {
      logger.error('Disable 2FA error', error);

      if (error instanceof z.ZodError) {
        return reply.status(400).send({
          success: false,
          error: 'Validation Error',
          message: error.errors[0].message,
        });
      }

      return reply.status(400).send({
        success: false,
        error: 'Disable Failed',
        message: error.message,
      });
    }
  });
}

