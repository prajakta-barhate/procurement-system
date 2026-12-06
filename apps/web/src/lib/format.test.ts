import { describe, expect, it } from 'vitest';
import { formatDate, formatCompactMoney, formatMoney } from './format';

describe('formatMoney', () => {
  it('formats rupees with Indian digit grouping and 2 decimals', () => {
    expect(formatMoney('125000')).toBe('₹1,25,000.00');
    expect(formatMoney('285.5')).toBe('₹285.50');
  });

  it('keeps large amounts exact (no float rounding)', () => {
    expect(formatMoney('9999999999.99')).toBe('₹9,99,99,99,999.99');
  });
});

describe('formatDate', () => {
  it('shows day, short month and year', () => {
    expect(formatDate('2026-12-05T10:00:00.000Z')).toBe('5 Dec 2026');
  });
});

describe('formatCompactMoney', () => {
  it('shortens to lakhs and crores, Indian style', () => {
    expect(formatCompactMoney('3267031.00')).toBe('₹32.7L');
    expect(formatCompactMoney('950.00')).toBe('₹950');
    expect(formatCompactMoney('0.00')).toBe('₹0');
  });
});
