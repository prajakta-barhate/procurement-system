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
  it('has 9: 3 draft, 4 submitted, 2 cancelled', () => {
    const count = (status: string) => rows.filter((row) => row.status === status).length;
    expect([count('DRAFT'), count('SUBMITTED'), count('CANCELLED')]).toEqual([3, 4, 2]);
  });

  it('numbers them in creation order without gaps', () => {
    expect(rows.map((row) => row.number)).toEqual(
      Array.from({ length: 9 }, (_, i) => `PR-2026-${String(i + 1).padStart(4, '0')}`),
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
