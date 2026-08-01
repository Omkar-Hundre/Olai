#!/usr/bin/env tsx
/**
 * List All Users Script
 * Usage: npx tsx scripts/list-users.ts
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function listUsers() {
  try {
    console.log('\n👥 Fetching all users...\n');
    
    const users = await prisma.user.findMany({
      select: {
        id: true,
        email: true,
        username: true,
        firstName: true,
        lastName: true,
        phone: true,
        isActive: true,
        isVerified: true,
        twoFactorEnabled: true,
        createdAt: true,
        lastLoginAt: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    if (users.length === 0) {
      console.log('❌ No users found in database\n');
      process.exit(0);
    }

    console.log(`✅ Found ${users.length} user(s):\n`);
    console.log('═'.repeat(80));

    users.forEach((user, index) => {
      console.log(`\n${index + 1}. User Details:`);
      console.log(`   📧 Email: ${user.email}`);
      console.log(`   👤 Username: ${user.username || 'N/A'}`);
      console.log(`   📛 Name: ${user.firstName || ''} ${user.lastName || ''}`.trim() || 'N/A');
      console.log(`   📱 Phone: ${user.phone || 'N/A'}`);
      console.log(`   🔐 2FA: ${user.twoFactorEnabled ? '✅ Enabled' : '❌ Disabled'}`);
      console.log(`   ✓ Active: ${user.isActive ? '✅ Yes' : '❌ No'}`);
      console.log(`   ✓ Verified: ${user.isVerified ? '✅ Yes' : '❌ No'}`);
      console.log(`   📅 Created: ${user.createdAt.toLocaleString()}`);
      console.log(`   🕐 Last Login: ${user.lastLoginAt ? user.lastLoginAt.toLocaleString() : 'Never'}`);
      console.log(`   🆔 ID: ${user.id}`);
    });

    console.log('\n' + '═'.repeat(80));
    console.log('\n💡 To reset a password, run:');
    console.log('   npx tsx scripts/reset-password.ts <email> <new-password>\n');

  } catch (error) {
    console.error('❌ Error fetching users:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

listUsers();

