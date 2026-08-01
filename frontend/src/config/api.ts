// Environment variable validation
const getApiUrl = (): string => {
  const envUrl = (import.meta as any).env?.VITE_API_URL;

  if (envUrl) {
    // Remove trailing slash if present
    return envUrl.replace(/\/$/, '');
  }

  // Default to localhost for development
  return 'http://localhost:9000';
};

export const API_CONFIG = {
  BASE_URL: getApiUrl(),
  ENDPOINTS: {
    AUTH: {
      SIGNUP: '/api/auth/signup',
      SIGNIN: '/api/auth/signin',
      VERIFY_2FA: '/api/auth/verify-2fa-login',
      LOGOUT: '/api/auth/logout',
      ME: '/api/auth/me',
      UPDATE_PROFILE: '/api/auth/profile',
    },
  },
  TIMEOUT: 300000, // 5 minutes for long-running searches and AI processes
  INFERENCE_TIMEOUT: 0, // No timeout for model inference (can take hours)
} as const;

// Validate configuration on import
if (typeof window !== 'undefined') {
  console.log('🔗 API Base URL:', API_CONFIG.BASE_URL);
}

