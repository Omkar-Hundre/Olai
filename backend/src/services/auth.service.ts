import { prisma } from '../db/client';
import { PasswordUtils } from '../utils/password';
import { SignUpInput, SignInInput } from '../utils/validation';
import { logger } from '../utils/logger';
import { authenticator } from 'otplib';
import { EncryptionUtils } from '../utils/encryption';

export interface AuthResponse {
  user: {
    id: string;
    email: string | null;
    phone: string | null;
    firstName: string | null;
    lastName: string | null;
    username: string | null;
    avatar: string | null;
    createdAt: Date;
  };
  token: string;
}

export class AuthService {
  /**
   * Register a new user
   */
  async signUp(data: SignUpInput): Promise<{ user: any }> {
    try {
      // Check if user already exists
      const existingUser = await prisma.user.findFirst({
        where: {
          OR: [
            { email: data.email || undefined },
            { phone: data.phone || undefined },
          ],
        },
      });

      if (existingUser) {
        throw new Error('User with this email or phone already exists');
      }

      // Hash password
      const hashedPassword = await PasswordUtils.hash(data.password);

      // Create user
      const user = await prisma.user.create({
        data: {
          email: data.email || '',
          phone: data.phone ?? null,
          password: hashedPassword,
          firstName: data.firstName ?? null,
          lastName: data.lastName ?? null,
        },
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

      logger.info('User registered successfully', { userId: user.id });

      return { user };
    } catch (error) {
      logger.error('Sign up failed', error);
      throw error;
    }
  }

  /**
   * Sign in a user
   */
  async signIn(data: SignInInput): Promise<{ user: any; requires2FA?: boolean; userId?: string }> {
    try {
      // Find user by email or phone
      const user = await prisma.user.findFirst({
        where: {
          OR: [
            { email: data.emailOrPhone },
            { phone: data.emailOrPhone },
          ],
        },
      });

      if (!user) {
        throw new Error('Invalid credentials');
      }

      // Verify password
      const isPasswordValid = await PasswordUtils.compare(
        data.password,
        user.password
      );

      if (!isPasswordValid) {
        throw new Error('Invalid credentials');
      }

      // Check if 2FA is enabled
      if (user.twoFactorEnabled) {
        logger.info('2FA required for user', { userId: user.id });
        return {
          user: { id: user.id },
          requires2FA: true,
          userId: user.id,
        };
      }

      // Update last login
      await prisma.user.update({
        where: { id: user.id },
        data: { lastLoginAt: new Date() },
      });

      logger.info('User signed in successfully', { userId: user.id });

      // Return user without password
      const { password, twoFactorSecret, ...userWithoutPassword } = user;

      return { user: userWithoutPassword };
    } catch (error) {
      logger.error('Sign in failed', error);
      throw error;
    }
  }

  /**
   * Verify 2FA code during login
   */
  async verify2FALogin(userId: string, token: string): Promise<{ user: any }> {
    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
      });

      if (!user) {
        throw new Error('User not found');
      }

      if (!user.twoFactorEnabled || !user.twoFactorSecret) {
        throw new Error('2FA is not enabled for this user');
      }

      // Decrypt and verify the token
      const decryptedSecret = EncryptionUtils.decrypt(user.twoFactorSecret);
      const isValid = authenticator.verify({ token, secret: decryptedSecret });

      if (!isValid) {
        throw new Error('Invalid 2FA code');
      }

      // Update last login
      await prisma.user.update({
        where: { id: user.id },
        data: { lastLoginAt: new Date() },
      });

      logger.info('User signed in successfully with 2FA', { userId: user.id });

      // Return user without password and 2FA secret
      const { password, twoFactorSecret, ...userWithoutPassword } = user;

      return { user: userWithoutPassword };
    } catch (error) {
      logger.error('2FA verification failed', error);
      throw error;
    }
  }

  /**
   * Get user by ID
   */
  async getUserById(userId: string) {
    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          email: true,
          phone: true,
          firstName: true,
          lastName: true,
          username: true,
          avatar: true,
          isVerified: true,
          isActive: true,
          createdAt: true,
          lastLoginAt: true,
        },
      });

      if (!user) {
        throw new Error('User not found');
      }

      return user;
    } catch (error) {
      logger.error('Get user failed', error);
      throw error;
    }
  }

  /**
   * Update user profile
   */
  async updateProfile(userId: string, data: any) {
    try {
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
    } catch (error) {
      logger.error('Update profile failed', error);
      throw error;
    }
  }

  /**
   * Create session
   */
  async createSession(userId: string, token: string, expiresAt: Date, meta?: any) {
    try {
      const session = await prisma.session.create({
        data: {
          userId,
          token,
          expiresAt,
          ipAddress: meta?.ipAddress || null,
          userAgent: meta?.userAgent || null,
        },
      });

      return session;
    } catch (error) {
      logger.error('Create session failed', error);
      throw error;
    }
  }

  /**
   * Delete session (logout)
   */
  async deleteSession(token: string) {
    try {
      await prisma.session.delete({
        where: { token },
      });

      logger.info('Session deleted');
    } catch (error) {
      logger.error('Delete session failed', error);
      throw error;
    }
  }
}

export const authService = new AuthService();

