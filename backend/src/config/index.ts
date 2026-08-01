import dotenv from 'dotenv';
import path from 'path';
import { existsSync } from 'fs';

// Load environment variables
const envPath = path.join(__dirname, '../../.env');
if (existsSync(envPath)) {
  dotenv.config({ path: envPath });
} else {
  console.warn(`Warning: .env file not found at ${envPath}`);
}

// Also try loading from process.cwd() as fallback
const cwdEnvPath = path.join(process.cwd(), '.env');
if (existsSync(cwdEnvPath) && !process.env.GOOGLE_CLOUD_CLIENT_ID) {
  dotenv.config({ path: cwdEnvPath });
}

export const config = {
  server: {
    port: parseInt(process.env.PORT || '9000', 10),
    host: process.env.HOST || '0.0.0.0',
    env: process.env.NODE_ENV || 'development',
  },
  database: {
    url: process.env.DATABASE_URL || 'file:./dev.db',
  },
  jwt: {
    secret: process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-this',
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  },
  cors: {
    origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  },
  utility: {
    userAgent: 'OLAI-Bot/1.0 (Workflow System)',
    defaultTimeout: 30000,
    maxRedirects: 10,
  },
  gemini: {
    apiKeys: [
      process.env.GEMINI_API_KEY_1,
      process.env.GEMINI_API_KEY_2,
      process.env.GEMINI_API_KEY_3,
    ].filter(Boolean) as string[],
  },
};

