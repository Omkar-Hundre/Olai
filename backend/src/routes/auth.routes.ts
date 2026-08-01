import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { authService } from '../services/auth.service';
import { signUpSchema, signInSchema, updateProfileSchema } from '../utils/validation';
import { authMiddleware } from '../middleware/auth.middleware';
import { getAuthenticatedUser } from '../utils/auth';
import { logger } from '../utils/logger';

export async function authRoutes(fastify: FastifyInstance) {
  // Sign Up
  fastify.post('/signup', async (request, reply) => {
    try {
      const body = signUpSchema.parse(request.body);
      
      const { user } = await authService.signUp(body);
      
      // Generate JWT token
      const token = fastify.jwt.sign({
        id: user.id,
        email: user.email,
        phone: user.phone,
      });

      // Create session
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 7); // 7 days
      
      await authService.createSession(user.id, token, expiresAt, {
        ipAddress: request.ip,
        userAgent: request.headers['user-agent'],
      });

      return reply.status(201).send({
        success: true,
        data: {
          user,
          token,
        },
        message: 'Account created successfully',
      });
    } catch (error: any) {
      logger.error('Sign up route error', error);
      
      if (error.name === 'ZodError') {
        return reply.status(400).send({
          success: false,
          error: 'Validation Error',
          details: error.errors,
        });
      }

      return reply.status(400).send({
        success: false,
        error: 'Sign Up Failed',
        message: error.message || 'Failed to create account',
      });
    }
  });

  // Sign In
  fastify.post('/signin', async (request, reply) => {
    try {
      const body = signInSchema.parse(request.body);

      const result = await authService.signIn(body);

      // If 2FA is required, return without token
      if (result.requires2FA) {
        return reply.send({
          success: true,
          data: {
            requires2FA: true,
            userId: result.userId,
          },
          message: '2FA verification required',
        });
      }

      const { user } = result;

      // Generate JWT token
      const token = fastify.jwt.sign({
        id: user.id,
        email: user.email,
        phone: user.phone,
      });

      // Create session
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 7);

      await authService.createSession(user.id, token, expiresAt, {
        ipAddress: request.ip,
        userAgent: request.headers['user-agent'],
      });

      return reply.send({
        success: true,
        data: {
          user,
          token,
        },
        message: 'Signed in successfully',
      });
    } catch (error: any) {
      logger.error('Sign in route error', error);

      if (error.name === 'ZodError') {
        return reply.status(400).send({
          success: false,
          error: 'Validation Error',
          details: error.errors,
        });
      }

      return reply.status(401).send({
        success: false,
        error: 'Sign In Failed',
        message: 'Invalid email/phone or password',
      });
    }
  });

  // Verify 2FA during login
  fastify.post('/verify-2fa-login', async (request, reply) => {
    try {
      const { userId, token } = request.body as { userId: string; token: string };

      if (!userId || !token) {
        return reply.status(400).send({
          success: false,
          error: 'Validation Error',
          message: 'userId and token are required',
        });
      }

      const { user } = await authService.verify2FALogin(userId, token);

      // Generate JWT token
      const jwtToken = fastify.jwt.sign({
        id: user.id,
        email: user.email,
        phone: user.phone,
      });

      // Create session
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 7);

      await authService.createSession(user.id, jwtToken, expiresAt, {
        ipAddress: request.ip,
        userAgent: request.headers['user-agent'],
      });

      return reply.send({
        success: true,
        data: {
          user,
          token: jwtToken,
        },
        message: 'Signed in successfully with 2FA',
      });
    } catch (error: any) {
      logger.error('2FA verification route error', error);

      return reply.status(401).send({
        success: false,
        error: '2FA Verification Failed',
        message: error.message || 'Invalid 2FA code',
      });
    }
  });

  // Get Current User (Protected)
  fastify.get('/me', {
    preHandler: authMiddleware as any,
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const authenticatedUser = getAuthenticatedUser(request);
      const userId = authenticatedUser.id;
      const user = await authService.getUserById(userId);

      return reply.send({
        success: true,
        data: { user },
      });
    } catch (error: any) {
      logger.error('Get user route error', error);
      
      return reply.status(404).send({
        success: false,
        error: 'User Not Found',
        message: error.message,
      });
    }
  });

  // Update Profile (Protected)
  fastify.patch('/profile', {
    preHandler: authMiddleware as any,
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const authenticatedUser = getAuthenticatedUser(request);
      const userId = authenticatedUser.id;
      const body = updateProfileSchema.parse(request.body);
      
      const user = await authService.updateProfile(userId, body);

      return reply.send({
        success: true,
        data: { user },
        message: 'Profile updated successfully',
      });
    } catch (error: any) {
      logger.error('Update profile route error', error);
      
      if (error.name === 'ZodError') {
        return reply.status(400).send({
          success: false,
          error: 'Validation Error',
          details: error.errors,
        });
      }

      return reply.status(400).send({
        success: false,
        error: 'Update Failed',
        message: error.message,
      });
    }
  });

  // Logout (Protected)
  fastify.post('/logout', {
    preHandler: authMiddleware as any,
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const token = request.headers.authorization?.replace('Bearer ', '');
      
      if (token) {
        await authService.deleteSession(token);
      }

      return reply.send({
        success: true,
        message: 'Logged out successfully',
      });
    } catch (error: any) {
      logger.error('Logout route error', error);
      
      return reply.status(500).send({
        success: false,
        error: 'Logout Failed',
        message: error.message,
      });
    }
  });

  // Health check
  fastify.get('/health', async (request, reply) => {
    return reply.send({
      success: true,
      message: 'Auth service is healthy',
      timestamp: new Date().toISOString(),
    });
  });
}

