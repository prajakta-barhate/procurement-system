import { describe, expect, it } from 'vitest';
import { UNITS_OF_MEASURE } from './enums.js';
import { allowsFractionalQuantity, describeQuantityRule } from './quantity.js';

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
