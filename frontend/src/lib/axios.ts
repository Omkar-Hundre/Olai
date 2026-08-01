import axios from 'axios';
import { API_CONFIG } from '@/config/api';
import { useAuthStore } from '@/store/authStore';

// Create axios instance
export const api = axios.create({
  baseURL: API_CONFIG.BASE_URL,
  timeout: API_CONFIG.TIMEOUT,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor
api.interceptors.request.use(
  (config) => {
    // Get token from localStorage
    const token = localStorage.getItem('olai_token');
    
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor
api.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    // Handle 401 Unauthorized
    if (error.response?.status === 401) {
      try {
        const logout = useAuthStore.getState().logout;
        logout();
      } catch (storeError) {
        console.error('Failed to access auth store during 401 handling:', storeError);
      localStorage.removeItem('olai_token');
      localStorage.removeItem('olai_user');
      }

      if (typeof window !== 'undefined' && window.location.pathname !== '/signin') {
        window.location.replace('/signin');
      }
    }
    
    return Promise.reject(error);
  }
);

