import { logger } from '../lib/logger.js';
import { prisma } from '../lib/prisma.js';
import { DEPARTMENTS, USERS } from './seed-data/foundation.js';
import { ITEMS } from './seed-data/items.js';
import { VENDORS } from './seed-data/vendors.js';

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

async function seedVendors(): Promise<void> {
  for (const vendor of VENDORS) {
    await prisma.vendor.upsert({ where: { id: vendor.id }, create: vendor, update: {} });
  }
}

async function seedItems(): Promise<void> {
  for (const item of ITEMS) {
    await prisma.item.upsert({ where: { id: item.id }, create: item, update: {} });
  }
}

async function main(): Promise<void> {
  await seedDepartments();
  await seedUsers();
  await seedVendors();
  await seedItems();
  logger.info(
    {
      departments: DEPARTMENTS.length,
      users: USERS.length,
      vendors: VENDORS.length,
      items: ITEMS.length,
    },
    'Seed complete',
  );
}

try {
  await main();
} finally {
  await prisma.$disconnect();
}
