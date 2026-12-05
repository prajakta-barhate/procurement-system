import { randomUUID } from 'node:crypto';
import type { Role, VendorInput } from '@procurement/shared';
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

let vendorSequence = 0;

export function vendorInput(overrides: Partial<VendorInput> = {}): VendorInput {
  vendorSequence += 1;
  return {
    code: `TST-${String(vendorSequence).padStart(4, '0')}`,
    name: `Test Vendor ${vendorSequence}`,
    contactPerson: 'Test Contact',
    email: `vendor${vendorSequence}@example.com`,
    phone: '+91 98765 43210',
    gstin: '27AAPFU0939F1ZV',
    address: '1 Test Street, Pune 411001',
    paymentTerms: 'NET_30',
    status: 'ACTIVE',
    ...overrides,
  };
}

export function createVendor(overrides: Partial<VendorInput> & { deletedAt?: Date } = {}) {
  const { deletedAt, ...input } = overrides;
  return prisma.vendor.create({ data: { ...vendorInput(input), deletedAt: deletedAt ?? null } });
}
