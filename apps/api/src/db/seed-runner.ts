import { APPROVAL_DECISIONS } from '@procurement/shared';
import type { Prisma, PrismaClient } from '../generated/prisma/client.js';
import { nextDocumentNumber } from '../lib/document-number.js';
import { DEPARTMENTS, USERS } from './seed-data/foundation.js';
import { ITEMS } from './seed-data/items.js';
import { buildSeedRequisitions, type SeedRequisition } from './seed-data/requisitions.js';
import { VENDORS } from './seed-data/vendors.js';

/**
 * Each seed step is all or nothing, but it runs hundreds of queries; over a hosted database
 * (one network round trip each) that takes longer than Prisma's 5-second default.
 */
const SEED_TRANSACTION = { maxWait: 20_000, timeout: 120_000 };

// Idempotent: inserts missing seed rows and never changes existing ones, so it is safe on
// every start. The exceptions fill gaps left by earlier versions: history for seed
// requisitions that predate approvals, and APR numbers for decisions that predate them.

export interface SeedResult {
  departments: number;
  users: number;
  vendors: number;
  items: number;
  requisitionsAdded: number;
  requisitionHistoriesAdded: number;
  decisionsNumbered: number;
}

export async function seedDatabase(client: PrismaClient, now: Date): Promise<SeedResult> {
  for (const department of DEPARTMENTS) {
    await client.department.upsert({
      where: { id: department.id },
      create: department,
      update: {},
    });
  }
  for (const { departmentCode, ...user } of USERS) {
    const data = { ...user, departmentId: departmentIdFor(departmentCode) };
    await client.user.upsert({ where: { id: user.id }, create: data, update: {} });
  }
  for (const vendor of VENDORS) {
    await client.vendor.upsert({ where: { id: vendor.id }, create: vendor, update: {} });
  }
  for (const item of ITEMS) {
    await client.item.upsert({ where: { id: item.id }, create: item, update: {} });
  }
  const requisitions = await seedRequisitions(client, now);
  const decisionsNumbered = await numberDecisions(client);
  return {
    departments: DEPARTMENTS.length,
    users: USERS.length,
    vendors: VENDORS.length,
    items: ITEMS.length,
    requisitionsAdded: requisitions.added,
    requisitionHistoriesAdded: requisitions.historyAdded,
    decisionsNumbered,
  };
}

/** Gives each approve or reject decision without an APR number one, oldest first. */
async function numberDecisions(client: PrismaClient): Promise<number> {
  const unnumbered = await client.approvalAction.findMany({
    where: { number: null, action: { in: [...APPROVAL_DECISIONS] } },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: { id: true, createdAt: true },
  });
  await client.$transaction(async (tx) => {
    for (const { id, createdAt } of unnumbered) {
      const number = await nextDocumentNumber(tx, 'APR', createdAt);
      await tx.approvalAction.update({ where: { id }, data: { number } });
    }
  }, SEED_TRANSACTION);
  return unnumbered.length;
}

function departmentIdFor(code: string): string {
  const department = DEPARTMENTS.find((d) => d.code === code);
  if (!department) throw new Error(`Seed data references unknown department ${code}`);
  return department.id;
}

/**
 * Adds each seed requisition that is missing, oldest first, numbered from the PR counter
 * like any other, so it can never clash with requisitions people raised. A seed
 * requisition added before approvals existed, still in its seeded status and without
 * history, gets its history (shifted to its own creation date). Nothing else is changed.
 */
async function seedRequisitions(
  client: PrismaClient,
  now: Date,
): Promise<{ added: number; historyAdded: number }> {
  const seeds = buildSeedRequisitions(now, departmentIdFor);
  const existing = await client.purchaseRequisition.findMany({
    where: { id: { in: seeds.map((seed) => seed.data.id) } },
    select: { id: true, status: true, createdAt: true, _count: { select: { history: true } } },
  });
  const existingById = new Map(existing.map((row) => [row.id, row]));
  let added = 0;
  let historyAdded = 0;

  await client.$transaction(async (tx) => {
    for (const seed of seeds) {
      const row = existingById.get(seed.data.id);
      if (!row) {
        await addRequisition(tx, seed);
        added += 1;
      } else if (needsHistory(row, seed)) {
        await addHistory(tx, seed, row.createdAt);
        historyAdded += 1;
      }
    }
  }, SEED_TRANSACTION);
  return { added, historyAdded };
}

/** Adds a seed requisition and, when purchasing has ordered it, its purchase order. */
async function addRequisition(
  tx: Prisma.TransactionClient,
  { data, history, order }: SeedRequisition,
) {
  const number = await nextDocumentNumber(tx, 'PR', data.createdAt);
  const orderNumber = order && (await nextDocumentNumber(tx, 'PO', order.data.orderDate));
  // A cancelled order's reopening names the order, as the API's does.
  const entries = history.map((entry) =>
    entry.action === 'PO_CANCEL' && orderNumber
      ? { ...entry, comment: `${orderNumber} cancelled: ${order.data.cancelReason ?? ''}` }
      : entry,
  );
  await tx.purchaseRequisition.create({ data: { ...data, number, history: { create: entries } } });
  if (order && orderNumber) {
    await tx.purchaseOrder.create({
      data: {
        ...order.data,
        number: orderNumber,
        requisitionId: data.id,
        lines: { create: order.lines },
      },
    });
  }
}

function needsHistory(
  row: { status: string; _count: { history: number } },
  seed: SeedRequisition,
): boolean {
  return row._count.history === 0 && row.status === seed.data.status && seed.history.length > 0;
}

/** Writes the seed history against an existing row, keeping its gaps from creation. */
async function addHistory(
  tx: Prisma.TransactionClient,
  { data, history }: SeedRequisition,
  createdAt: Date,
) {
  const shift = (date: Date) =>
    new Date(date.getTime() - data.createdAt.getTime() + createdAt.getTime());
  const entries = history.map((entry) => ({
    ...entry,
    requisitionId: data.id,
    createdAt: shift(entry.createdAt),
  }));
  await tx.approvalAction.createMany({ data: entries });
  const at = (date: Date | string | null | undefined) => (date ? shift(new Date(date)) : null);
  await tx.purchaseRequisition.update({
    where: { id: data.id },
    data: {
      submittedAt: at(data.submittedAt),
      approvedAt: at(data.approvedAt),
      statusChangedAt: at(data.statusChangedAt) ?? createdAt,
    },
  });
}
