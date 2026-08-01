import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function checkData() {
  try {
    const projects = await prisma.project.findMany();
    console.log('--- Projects ---');
    console.log(JSON.stringify(projects, null, 2));
    
    const workflows = await prisma.workflow.findMany();
    console.log('--- Workflows ---');
    console.log(JSON.stringify(workflows, null, 2));
    
  } catch (err) {
    console.error(err);
  } finally {
    await prisma.$disconnect();
  }
}

checkData();
