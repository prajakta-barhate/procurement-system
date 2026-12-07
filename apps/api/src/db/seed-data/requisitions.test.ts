import { quantityFitsUnit } from '@procurement/shared';
import { describe, expect, it } from 'vitest';
import type { Prisma } from '../../generated/prisma/client.js';
import { moneyString } from '../../lib/money.js';
import { ITEMS } from './items.js';
import { buildSeedRequisitions } from './requisitions.js';
import { VENDORS } from './vendors.js';

const NOW = new Date('2026-12-06T06:00:00Z');
const seeds = buildSeedRequisitions(NOW, (code) => `dept-${code}`);
const rows = seeds.map((seed) => seed.data);
const linesOf = (row: (typeof rows)[number]) =>
  (row.lines?.create ?? []) as { itemId: string; quantity: string }[];

describe('seed requisitions', () => {
  it('has 75 across the statuses of Steps 5 to 7', () => {
    const count = (status: string) => rows.filter((row) => row.status === status).length;
    expect(
      [
        'DRAFT',
        'SUBMITTED',
        'CANCELLED',
        'MANAGER_APPROVED',
        'APPROVED',
        'REJECTED',
        'PO_CREATED',
      ].map(count),
    ).toEqual([3, 42, 2, 15, 4, 2, 7]);
  });

  it('gives every ordered requisition an order dated by its PO_CREATE step', () => {
    const ordered = seeds.filter((seed) => seed.data.status === 'PO_CREATED');
    expect(ordered.every((seed) => seed.order)).toBe(true);
    for (const seed of ordered) {
      const step = seed.history.find((entry) => entry.action === 'PO_CREATE');
      expect(seed.order?.data.createdAt, seed.data.id).toEqual(step?.createdAt);
      expect((seed.order?.data.statusChangedAt as Date).getTime()).toBeLessThan(NOW.getTime());
    }
    expect(seeds.filter((seed) => seed.order)).toHaveLength(8);
  });

  it('sends the requisition of the cancelled order back to approved, when it was cancelled', () => {
    const cancelled = seeds.filter((seed) => seed.order?.data.status === 'CANCELLED');
    expect(cancelled).toHaveLength(1);
    for (const seed of cancelled) {
      expect(seed.data.status).toBe('APPROVED');
      expect(seed.history.map((entry) => entry.action).slice(-2)).toEqual([
        'PO_CREATE',
        'PO_CANCEL',
      ]);
      expect(seed.history.at(-1)?.createdAt).toEqual(seed.order?.data.cancelledAt);
      expect(seed.data.statusChangedAt).toEqual(seed.order?.data.cancelledAt);
    }
  });

  it('gives the IT and Operations managers and finance about 15 each to decide', () => {
    const waiting = (status: string, department?: string) =>
      rows.filter(
        (row) => row.status === status && (!department || row.departmentId === department),
      ).length;
    expect([
      waiting('SUBMITTED', 'dept-RND'),
      waiting('SUBMITTED', 'dept-PRD'),
      waiting('SUBMITTED', 'dept-QC'),
      waiting('SUBMITTED', 'dept-MKT'),
      waiting('MANAGER_APPROVED'),
    ]).toEqual([15, 15, 6, 6, 15]);
  });

  it('lists them oldest first with unique ids', () => {
    const times = rows.map((row) => row.createdAt.getTime());
    expect(times).toEqual([...times].sort((a, b) => a - b));
    expect(new Set(rows.map((row) => row.id)).size).toBe(rows.length);
  });

  it('gives each manager a submitted one below and one above the threshold', () => {
    const waiting = rows.filter((row) => row.status === 'SUBMITTED');
    for (const department of ['dept-RND', 'dept-PRD']) {
      const totals = waiting
        .filter((row) => row.departmentId === department)
        .map((row) => row.totalAmount as Prisma.Decimal);
      expect(
        totals.some((total) => total.greaterThan(50000)),
        department,
      ).toBe(true);
      expect(
        totals.some((total) => total.lessThanOrEqualTo(50000)),
        department,
      ).toBe(true);
    }
  });

  it('has totals below, exactly at and above ₹50,000', () => {
    const totals = rows.map((row) => moneyString(row.totalAmount as Prisma.Decimal));
    expect(totals).toContain('50000.00');
    expect(totals.some((total) => Number(total) > 50000)).toBe(true);
    expect(totals.some((total) => Number(total) < 50000)).toBe(true);
  });

  it('uses only active items and vendors, with quantities that fit each unit', () => {
    for (const row of rows) {
      if (row.preferredVendorId) {
        expect(VENDORS.find((v) => v.id === row.preferredVendorId)?.status).toBe('ACTIVE');
      }
      for (const line of linesOf(row)) {
        const item = ITEMS.find((i) => i.id === line.itemId);
        expect(item?.status, row.id).toBe('ACTIVE');
        expect(item && quantityFitsUnit(line.quantity, item.unitOfMeasure), row.id).toBe(true);
      }
    }
  });

  it('gives each requester at least one submitted requisition, with future dates when open', () => {
    const submitted = rows.filter((row) => row.status === 'SUBMITTED');
    expect(new Set(submitted.map((row) => row.requesterId)).size).toBe(4);
    for (const row of rows.filter((r) => r.status !== 'CANCELLED')) {
      expect((row.requiredBy as Date).getTime()).toBeGreaterThan(NOW.getTime());
    }
  });
});

type HistoryEntry = {
  action: string;
  fromStatus: string;
  toStatus: string;
  comment: string | null;
  createdAt: Date;
};
const historyOf = (row: (typeof rows)[number]): HistoryEntry[] =>
  seeds.find((seed) => seed.data === row)?.history as HistoryEntry[];

describe('seed approval history', () => {
  it('ends in each requisition’s status, one day per step, all in the past', () => {
    for (const row of rows) {
      const history = historyOf(row);
      expect(history.at(-1)?.toStatus ?? 'DRAFT', row.id).toBe(row.status);
      let previous = row.createdAt as Date;
      for (const entry of history) {
        expect(entry.createdAt.getTime(), row.id).toBeGreaterThan(previous.getTime());
        previous = entry.createdAt;
      }
      expect(previous.getTime(), row.id).toBeLessThan(NOW.getTime());
      expect(row.statusChangedAt, row.id).toEqual(previous);
    }
  });

  it('asks finance only above the threshold', () => {
    for (const row of rows.filter((r) => r.status === 'APPROVED')) {
      const above = (row.totalAmount as Prisma.Decimal).greaterThan(50000);
      const actions = historyOf(row).map((entry) => entry.action);
      expect(actions.includes('FINANCE_APPROVE'), row.id).toBe(above);
      expect(row.approvedAt, row.id).toEqual(historyOf(row).at(-1)?.createdAt);
    }
  });

  it('gives every rejection a reason', () => {
    const rejections = rows.flatMap(historyOf).filter((entry) => entry.action === 'REJECT');
    expect(rejections).toHaveLength(3);
    for (const entry of rejections) expect(entry.comment).toBeTruthy();
  });

  it('has one requisition resubmitted after a rejection', () => {
    const resubmitted = rows.filter((row) =>
      historyOf(row).some((entry) => entry.action === 'RESUBMIT'),
    );
    expect(resubmitted.map((row) => row.status)).toEqual(['SUBMITTED']);
  });
});
