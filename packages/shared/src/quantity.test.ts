import { describe, expect, it } from 'vitest';
import { UNITS_OF_MEASURE } from './enums.js';
import {
  allowsFractionalQuantity,
  describeQuantityRule,
  quantityFitsUnit,
  quantitySchema,
} from './quantity.js';

describe('quantity rules', () => {
  it('allows decimals only for measured units', () => {
    const fractional = UNITS_OF_MEASURE.filter(allowsFractionalQuantity);
    expect(fractional).toEqual(['KG', 'LITRE', 'METRE']);
  });

  it('describes the rule for a unit', () => {
    expect(describeQuantityRule('NOS')).toBe('Whole numbers only');
    expect(describeQuantityRule('KG')).toBe('Up to 3 decimal places, e.g. 2.5');
  });
});

describe('quantitySchema', () => {
  it.each(['1', '2.5', '0.125', '999999999.999'])('accepts %j', (value) => {
    expect(quantitySchema.safeParse(value).success).toBe(true);
  });

  it.each(['', '0', '0.000', '-1', '1.2345', '1e3', '1,000'])('rejects %j', (value) => {
    expect(quantitySchema.safeParse(value).success).toBe(false);
  });
});

describe('quantityFitsUnit', () => {
  it('accepts fractions only for measured units', () => {
    expect(quantityFitsUnit('2.5', 'KG')).toBe(true);
    expect(quantityFitsUnit('2.5', 'NOS')).toBe(false);
    expect(quantityFitsUnit('3', 'BOX')).toBe(true);
    expect(quantityFitsUnit('3.000', 'BOX')).toBe(true);
  });
});
