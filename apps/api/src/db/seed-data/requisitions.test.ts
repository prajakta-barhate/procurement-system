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
  it('has 17 across the statuses of Steps 5 and 6', () => {
    const count = (status: string) => rows.filter((row) => row.status === status).length;
    expect(
      ['DRAFT', 'SUBMITTED', 'CANCELLED', 'MANAGER_APPROVED', 'APPROVED', 'REJECTED'].map(count),
    ).toEqual([3, 4, 2, 3, 3, 2]);
  });

  it('numbers them in creation order without gaps', () => {
    expect(rows.map((row) => row.number)).toEqual(
      Array.from({ length: 17 }, (_, i) => `PR-2026-${String(i + 1).padStart(4, '0')}`),
    );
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
        expect(item?.status, row.number).toBe('ACTIVE');
        expect(item && quantityFitsUnit(line.quantity, item.unitOfMeasure), row.number).toBe(true);
      }
    }
  });

  it('gives each requester at least one submitted requisition, with future dates when open', () => {
    const submitted = rows.filter((row) => row.status === 'SUBMITTED');
    expect(new Set(submitted.map((row) => row.requesterId)).size).toBe(2);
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
const historyOf = (row: (typeof rows)[number]) => (row.history?.create ?? []) as HistoryEntry[];

describe('seed approval history', () => {
  it('ends in each requisition’s status, one day per step, all in the past', () => {
    for (const row of rows) {
      const history = historyOf(row);
      expect(history.at(-1)?.toStatus ?? 'DRAFT', row.number).toBe(row.status);
      let previous = row.createdAt as Date;
      for (const entry of history) {
        expect(entry.createdAt.getTime(), row.number).toBeGreaterThan(previous.getTime());
        previous = entry.createdAt;
      }
      expect(previous.getTime(), row.number).toBeLessThan(NOW.getTime());
      expect(row.statusChangedAt, row.number).toEqual(previous);
    }
  });

  it('asks finance only above the threshold', () => {
    for (const row of rows.filter((r) => r.status === 'APPROVED')) {
      const above = (row.totalAmount as Prisma.Decimal).greaterThan(50000);
      const actions = historyOf(row).map((entry) => entry.action);
      expect(actions.includes('FINANCE_APPROVE'), row.number).toBe(above);
      expect(row.approvedAt, row.number).toEqual(historyOf(row).at(-1)?.createdAt);
    }
  });

  it('gives every rejection a reason', () => {
    const rejections = rows.flatMap(historyOf).filter((entry) => entry.action === 'REJECT');
    expect(rejections).toHaveLength(2);
    for (const entry of rejections) expect(entry.comment).toBeTruthy();
  });
});
