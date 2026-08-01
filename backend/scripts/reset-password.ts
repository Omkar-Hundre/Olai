#!/usr/bin/env tsx
/**
 * Password Reset Script
 * Usage: npx tsx scripts/reset-password.ts <email> <new-password>
 */

import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function resetPassword(email: string, newPassword: string) {
  try {
    console.log(`\n🔐 Resetting password for: ${email}`);
    
    // Find user
    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      console.error(`❌ User not found: ${email}`);
      process.exit(1);
    }

    // Validate new password
    if (newPassword.length < 8) {
      console.error('❌ Password must be at least 8 characters long');
      process.exit(1);
    }

    // Hash new password
    console.log('🔄 Hashing new password...');
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    // Update password
    console.log('💾 Updating password in database...');
    await prisma.user.update({
      where: { email },
      data: { 
        password: hashedPassword,
        updatedAt: new Date(),
      },
    });

    console.log('✅ Password reset successfully!');
    console.log(`\n📧 Email: ${email}`);
    console.log(`🔑 New Password: ${newPassword}`);
    console.log('\n⚠️  Please change your password after logging in!\n');

  } catch (error) {
    console.error('❌ Error resetting password:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

// Main
const args = process.argv.slice(2);

if (args.length !== 2) {
  console.log('\n📖 Usage: npx tsx scripts/reset-password.ts <email> <new-password>');
  console.log('\n📝 Example: npx tsx scripts/reset-password.ts user@example.com MyNewPass123\n');
  process.exit(1);
}

const [email, newPassword] = args;
resetPassword(email, newPassword);

