import { logger } from '../lib/logger.js';
import { prisma } from '../lib/prisma.js';
import { DEPARTMENTS, USERS } from './seed-data/foundation.js';

// Idempotent: inserts missing seed rows and never changes existing ones, so it is safe on every start.
async function seedDepartments(): Promise<void> {
  for (const department of DEPARTMENTS) {
    await prisma.department.upsert({
      where: { id: department.id },
      create: department,
      update: {},
    });
  }
}

function departmentIdFor(code: string): string {
  const department = DEPARTMENTS.find((d) => d.code === code);
  if (!department) {
    throw new Error(`Seed user references unknown department ${code}`);
  }
  return department.id;
}

async function seedUsers(): Promise<void> {
  for (const { departmentCode, ...user } of USERS) {
    const data = { ...user, departmentId: departmentIdFor(departmentCode) };
    await prisma.user.upsert({ where: { id: user.id }, create: data, update: {} });
  }
}

async function main(): Promise<void> {
  await seedDepartments();
  await seedUsers();
  logger.info({ departments: DEPARTMENTS.length, users: USERS.length }, 'Seed complete');
}

try {
  await main();
} finally {
  await prisma.$disconnect();
}
