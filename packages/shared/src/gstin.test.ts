import { describe, expect, it } from 'vitest';
import { gstinCheckCharacter, isValidGstin } from './gstin.js';

describe('GSTIN', () => {
  it('accepts the sample GSTIN published by the GST portal', () => {
    expect(isValidGstin('27AAPFU0939F1ZV')).toBe(true);
  });

  it('computes the check character from the first 14 characters', () => {
    expect(gstinCheckCharacter('27AAPFU0939F1Z')).toBe('V');
  });

  it('rejects a GSTIN whose check character is wrong', () => {
    expect(isValidGstin('27AAPFU0939F1ZW')).toBe(false);
  });

  it.each(['', '27AAPFU0939F1Z', '27AAPFU0939F1ZVX', '2AAAPFU0939F1ZV', '27aapfu0939f1zv'])(
    'rejects badly shaped %j',
    (value) => {
      expect(isValidGstin(value)).toBe(false);
    },
  );
});
