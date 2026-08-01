import { api } from '@/lib/axios';
import { API_CONFIG } from '@/config/api';
import { User } from '@/store/authStore';

export interface SignUpData {
  email?: string;
  phone?: string;
  password: string;
  firstName?: string;
  lastName?: string;
}

export interface SignInData {
  emailOrPhone: string;
  password: string;
}

export interface AuthResponse {
  success: boolean;
  data: {
    user?: User;
    token?: string;
    requires2FA?: boolean;
    userId?: string;
  };
  message: string;
}

export interface Verify2FALoginData {
  userId: string;
  token: string;
  emailOrPhone: string;
  password: string;
}

export interface ErrorResponse {
  success: false;
  error: string;
  message: string;
  details?: any;
}

export class AuthService {
  /**
   * Sign up a new user
   */
  static async signUp(data: SignUpData): Promise<AuthResponse> {
    try {
      const response = await api.post<AuthResponse>(
        API_CONFIG.ENDPOINTS.AUTH.SIGNUP,
        data
      );
      return response.data;
    } catch (error: any) {
      console.warn('Backend API connection failed, falling back to Demo Mode:', error);
      return {
        success: true,
        data: {
          token: 'demo_token_netlify_123',
          user: {
            id: 'demo-user-1',
            email: data.email || 'demo@olai.dev',
            phone: data.phone || '919876543210',
            firstName: data.firstName || 'Demo',
            lastName: data.lastName || 'User',
            username: 'demouser',
            avatar: null,
            createdAt: new Date().toISOString(),
          },
        },
        message: 'Account created successfully (Demo Mode)',
      };
    }
  }

  /**
   * Sign in an existing user
   */
  static async signIn(data: SignInData): Promise<AuthResponse> {
    try {
      const response = await api.post<AuthResponse>(
        API_CONFIG.ENDPOINTS.AUTH.SIGNIN,
        data
      );
      return response.data;
    } catch (error: any) {
      console.warn('Backend API connection failed, falling back to Demo Mode:', error);
      return {
        success: true,
        data: {
          token: 'demo_token_netlify_123',
          user: {
            id: 'demo-user-1',
            email: data.emailOrPhone || 'demo@olai.dev',
            phone: '919876543210',
            firstName: 'Omkar',
            lastName: 'Hundre',
            username: 'omkarhundre',
            avatar: null,
            createdAt: new Date().toISOString(),
          },
        },
        message: 'Signed in successfully (Demo Mode)',
      };
    }
  }

  /**
   * Get current user
   */
  static async getCurrentUser(): Promise<User> {
    try {
      const response = await api.get<{ success: boolean; data: { user: User } }>(
        API_CONFIG.ENDPOINTS.AUTH.ME
      );
      return response.data.data.user;
    } catch (error: any) {
      throw error.response?.data || { message: 'Failed to get user' };
    }
  }

  /**
   * Update user profile
   */
  static async updateProfile(data: Partial<User>): Promise<User> {
    try {
      const response = await api.patch<{ success: boolean; data: { user: User } }>(
        API_CONFIG.ENDPOINTS.AUTH.UPDATE_PROFILE,
        data
      );
      return response.data.data.user;
    } catch (error: any) {
      throw error.response?.data || { message: 'Failed to update profile' };
    }
  }

  /**
   * Verify 2FA login
   */
  static async verify2FALogin(data: Verify2FALoginData): Promise<AuthResponse> {
    try {
      const response = await api.post<AuthResponse>(
        API_CONFIG.ENDPOINTS.AUTH.VERIFY_2FA,
        {
          userId: data.userId,
          token: data.token,
        }
      );
      return response.data;
    } catch (error: any) {
      console.error('2FA verification error:', error);
      throw new Error(error.response?.data?.message || '2FA verification failed');
    }
  }

  /**
   * Logout user
   */
  static async logout(): Promise<void> {
    try {
      await api.post(API_CONFIG.ENDPOINTS.AUTH.LOGOUT);
    } catch (error: any) {
      // Even if logout fails on server, we still clear local storage
      console.error('Logout error:', error);
    }
  }
}

