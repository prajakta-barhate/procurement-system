import { describe, expect, it } from 'vitest';
import { addMoney, amountSchema, estimateLineTotal, moneySchema } from './money.js';

describe('moneySchema', () => {
  it.each(['1', '1250', '1250.5', '1250.50', ' 99.99 ', '9999999999.99'])('accepts %j', (value) => {
    expect(moneySchema.safeParse(value).success).toBe(true);
  });

  it.each(['', '0', '0.00', '-5', '12.345', '1,250', 'abc', '12345678901'])(
    'rejects %j',
    (value) => {
      expect(moneySchema.safeParse(value).success).toBe(false);
    },
  );

  it('keeps the value as a trimmed string, never a number', () => {
    expect(moneySchema.parse(' 1250.50 ')).toBe('1250.50');
  });
});

describe('estimateLineTotal', () => {
  it.each([
    ['3', '285.00', '855.00'],
    ['2.5', '46.10', '115.25'],
    ['0.333', '0.05', '0.02'],
    ['1.005', '1', '1.01'],
    ['12', '12500', '150000.00'],
  ])('%s × %s = %s', (quantity, price, total) => {
    expect(estimateLineTotal(quantity, price)).toBe(total);
  });

  it.each([
    ['', '10'],
    ['2', ''],
    ['1.2345', '10'],
    ['2', '1.005'],
    ['-1', '10'],
    ['abc', '10'],
  ])('is undefined while %s × %s is not a valid pair', (quantity, price) => {
    expect(estimateLineTotal(quantity, price)).toBeUndefined();
  });
});

describe('addMoney', () => {
  it('adds exactly', () => {
    expect(addMoney(['855.00', '115.25'])).toBe('970.25');
    expect(addMoney(['0.10', '0.20'])).toBe('0.30');
    expect(addMoney([])).toBe('0.00');
  });
});

describe('amountSchema', () => {
  it('accepts server totals, zero included', () => {
    for (const value of ['0.00', '970.25', '3267031.00']) {
      expect(amountSchema.safeParse(value).success, value).toBe(true);
    }
  });

  it('refuses amounts without exactly 2 decimals', () => {
    for (const value of ['0', '970.5', '-1.00', '1,000.00']) {
      expect(amountSchema.safeParse(value).success, value).toBe(false);
    }
  });
});
