import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { itemInputSchema, itemListQuerySchema, itemUpdateSchema } from './item.js';

const valid = {
  code: ' itm-001 ',
  name: 'A4 copier paper, 75 gsm',
  category: 'PACKAGING',
  unitOfMeasure: 'REAM',
  estimatedUnitPrice: '285.00',
};

describe('itemInputSchema', () => {
  it('normalises the code and defaults description and status', () => {
    expect(itemInputSchema.parse(valid)).toEqual({
      ...valid,
      code: 'ITM-001',
      description: '',
      status: 'ACTIVE',
    });
  });

  it('reports each invalid field', () => {
    const result = itemInputSchema.safeParse({
      code: 'x',
      name: '',
      category: 'TOYS',
      unitOfMeasure: 'GALLON',
      estimatedUnitPrice: '0',
    });
    expect(result.success).toBe(false);
    expect(
      Object.keys(result.error ? z.flattenError(result.error).fieldErrors : {}).sort(),
    ).toEqual(['category', 'code', 'estimatedUnitPrice', 'name', 'unitOfMeasure']);
  });
});

describe('itemUpdateSchema', () => {
  it('keeps omitted fields out instead of defaulting them', () => {
    expect(itemUpdateSchema.parse({ name: 'New name' })).toEqual({ name: 'New name' });
  });

  it('rejects an empty change', () => {
    expect(itemUpdateSchema.safeParse({}).success).toBe(false);
  });
});

describe('itemListQuerySchema', () => {
  it('filters by category and status, and ignores empty filters', () => {
    expect(
      itemListQuerySchema.parse({ category: 'RAW_MATERIALS,PACKAGING', status: '' }),
    ).toMatchObject({
      category: ['RAW_MATERIALS', 'PACKAGING'],
      status: undefined,
    });
    expect(itemListQuerySchema.safeParse({ category: 'RAW_MATERIALS,TOYS' }).success).toBe(false);
  });

  it('only sorts by whitelisted fields', () => {
    for (const sortBy of ['deletedAt', 'category']) {
      expect(itemListQuerySchema.safeParse({ sortBy }).success).toBe(false);
    }
    expect(itemListQuerySchema.parse({ sortBy: 'estimatedUnitPrice' }).sortBy).toBe(
      'estimatedUnitPrice',
    );
  });
});
