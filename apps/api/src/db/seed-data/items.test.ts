import { ITEM_CATEGORIES, itemInputSchema } from '@procurement/shared';
import { describe, expect, it } from 'vitest';
import { ITEMS } from './items.js';

describe('seed items', () => {
  it('has 30 items, 2 of them inactive', () => {
    expect(ITEMS).toHaveLength(30);
    expect(ITEMS.filter((item) => item.status === 'INACTIVE')).toHaveLength(2);
  });

  it('covers every category and several units of measure', () => {
    expect(new Set(ITEMS.map((item) => item.category))).toEqual(new Set(ITEM_CATEGORIES));
    expect(new Set(ITEMS.map((item) => item.unitOfMeasure)).size).toBeGreaterThanOrEqual(6);
  });

  it('passes the same validation as user input', () => {
    for (const { id, ...item } of ITEMS) {
      expect(itemInputSchema.safeParse(item).success, item.code).toBe(true);
    }
  });

  it('uses unique ids and codes', () => {
    expect(new Set(ITEMS.map((item) => item.id)).size).toBe(ITEMS.length);
    expect(new Set(ITEMS.map((item) => item.code)).size).toBe(ITEMS.length);
  });
});
