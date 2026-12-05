import type { UserSummary } from '@procurement/shared';
import { prisma } from '../../lib/prisma.js';

export interface AuthUser {
  id: string;
  name: string;
  role: UserSummary['role'];
  departmentId: string;
}

const userSummarySelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  department: { select: { id: true, code: true, name: true } },
} as const;

export function findAuthUser(id: string): Promise<AuthUser | null> {
  return prisma.user.findUnique({
    where: { id },
    select: { id: true, name: true, role: true, departmentId: true },
  });
}

export function listUsers(): Promise<UserSummary[]> {
  return prisma.user.findMany({
    select: userSummarySelect,
    orderBy: [{ role: 'asc' }, { name: 'asc' }],
  });
}

export function getUserSummary(id: string): Promise<UserSummary | null> {
  return prisma.user.findUnique({ where: { id }, select: userSummarySelect });
}
