import { PrismaClient } from '@prisma/client';
import { logger } from '../utils/logger';

// Singleton pattern for Prisma Client
class DatabaseClient {
  private static instance: PrismaClient;

  private constructor() {}

  static getInstance(): PrismaClient {
    if (!DatabaseClient.instance) {
      DatabaseClient.instance = new PrismaClient({
        log: process.env.NODE_ENV === 'development' 
          ? ['query', 'error', 'warn'] 
          : ['error'],
      });

      // Handle graceful shutdown
      DatabaseClient.instance.$connect()
        .then(() => logger.info('Database connected successfully'))
        .catch((error) => {
          logger.error('Database connection failed', error);
          process.exit(1);
        });
    }

    return DatabaseClient.instance;
  }

  static async disconnect(): Promise<void> {
    if (DatabaseClient.instance) {
      await DatabaseClient.instance.$disconnect();
      logger.info('Database disconnected');
    }
  }
}

export const prisma = DatabaseClient.getInstance();

