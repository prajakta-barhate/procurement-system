import { randomUUID } from 'node:crypto';
import type { Role } from '@procurement/shared';
import { prisma } from '../src/lib/prisma.js';

export function createDepartment(overrides: { code?: string; name?: string } = {}) {
  const suffix = randomUUID().slice(0, 8).toUpperCase();
  return prisma.department.create({
    data: { code: overrides.code ?? `D${suffix}`, name: overrides.name ?? `Department ${suffix}` },
  });
}

export async function createUser(overrides: { role?: Role; name?: string } = {}) {
  const department = await createDepartment();
  const suffix = randomUUID().slice(0, 8);
  return prisma.user.create({
    data: {
      name: overrides.name ?? `User ${suffix}`,
      email: `user.${suffix}@example.com`,
      role: overrides.role ?? 'REQUESTER',
      departmentId: department.id,
    },
  });
}
