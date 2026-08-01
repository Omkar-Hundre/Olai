/**
 * System Information Collection Script
 * 
 * This script collects system information and saves it to the database.
 * It runs automatically on server startup and can be triggered manually.
 */

import { systemService } from '../services/system.service';
import { logger } from '../utils/logger';
import { prisma } from '../db/client';

export async function collectAndSaveSystemInfo(userId?: string): Promise<void> {
  try {
    logger.info('🔍 Collecting system information...');

    // Collect system information
    const systemInfo = await systemService.collectSystemInfo();

    // If userId is provided, save to database
    if (userId) {
      systemInfo.userId = userId;
      systemInfo.timestamp = new Date().toISOString();
      
      await systemService.saveSystemInfo(systemInfo);
      logger.info('✅ System information collected and saved to database');
    } else {
      logger.info('✅ System information collected (not saved - no user ID provided)');
    }

    // Log summary
    logger.info('📊 System Summary:');
    logger.info(`   OS: ${systemInfo.os.name} ${systemInfo.os.version}`);
    logger.info(`   CPU: ${systemInfo.cpu.model} (${systemInfo.cpu.cores} cores)`);
    logger.info(`   Memory: ${formatBytes(systemInfo.memory.total)} (${systemInfo.memory.usage.toFixed(1)}% used)`);
    logger.info(`   Storage: ${formatBytes(systemInfo.storage.total)} (${systemInfo.storage.usage.toFixed(1)}% used)`);
    if (systemInfo.gpu) {
      logger.info(`   GPU: ${systemInfo.gpu.model} (${formatBytes(systemInfo.gpu.memory)})`);
    }
  } catch (error) {
    logger.error('❌ Failed to collect system information:', error);
    throw error;
  }
}

/**
 * Collect system info for all users
 * This is useful for updating system info for all users on startup
 */
export async function collectSystemInfoForAllUsers(): Promise<void> {
  try {
    logger.info('🔍 Collecting system information for all users...');

    // Get all users
    const users = await prisma.user.findMany({
      select: { id: true, email: true },
    });

    if (users.length === 0) {
      logger.info('ℹ️  No users found. Skipping system info collection.');
      return;
    }

    logger.info(`📝 Found ${users.length} user(s). Collecting system info...`);

    // Collect system info once (it's the same for all users on this machine)
    const systemInfo = await systemService.collectSystemInfo();

    // Save for each user (will update existing records instead of creating duplicates)
    for (const user of users) {
      try {
        systemInfo.userId = user.id;
        systemInfo.timestamp = new Date().toISOString();
        
        await systemService.saveSystemInfo(systemInfo);
        logger.info(`✅ System info updated for user: ${user.email}`);
      } catch (error) {
        logger.error(`❌ Failed to save system info for user ${user.email}:`, error);
      }
    }

    logger.info('✅ System information collection completed for all users');
  } catch (error) {
    logger.error('❌ Failed to collect system information for all users:', error);
    throw error;
  }
}

/**
 * Clean up duplicate system info records
 * This keeps only the latest record for each user and deletes all older ones
 */
export async function cleanupDuplicateSystemInfo(): Promise<void> {
  try {
    logger.info('🧹 Cleaning up duplicate system info records...');

    // Get all users
    const users = await prisma.user.findMany({
      select: { id: true, email: true },
    });

    if (users.length === 0) {
      logger.info('ℹ️  No users found. Skipping cleanup.');
      return;
    }

    let totalDeleted = 0;

    for (const user of users) {
      try {
        // Get all system info records for this user, ordered by timestamp (newest first)
        const allRecords = await prisma.systemInfo.findMany({
          where: { userId: user.id },
          orderBy: { timestamp: 'desc' },
        });

        if (allRecords.length > 1) {
          // Keep the latest one (first in the sorted list)
          const latestRecord = allRecords[0];
          
          // Delete all older records
          const recordsToDelete = allRecords.slice(1);
          const deleteIds = recordsToDelete.map(r => r.id);
          
          await prisma.systemInfo.deleteMany({
            where: {
              id: { in: deleteIds },
              userId: user.id,
            },
          });

          totalDeleted += recordsToDelete.length;
          logger.info(`🗑️  Deleted ${recordsToDelete.length} duplicate record(s) for user: ${user.email} (kept latest)`);
        }
      } catch (error) {
        logger.error(`❌ Failed to cleanup system info for user ${user.email}:`, error);
      }
    }

    if (totalDeleted > 0) {
      logger.info(`✅ Cleanup completed. Deleted ${totalDeleted} duplicate record(s) total.`);
    } else {
      logger.info('✅ No duplicate records found. Database is clean.');
    }
  } catch (error) {
    logger.error('❌ Failed to cleanup duplicate system info:', error);
    throw error;
  }
}

/**
 * Format bytes to human-readable format
 */
function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 Bytes';

  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));

  return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
}

/**
 * Run the script if executed directly
 */
if (require.main === module) {
  collectSystemInfoForAllUsers()
    .then(() => {
      logger.info('✅ Script completed successfully');
      process.exit(0);
    })
    .catch((error) => {
      logger.error('❌ Script failed:', error);
      process.exit(1);
    });
}

