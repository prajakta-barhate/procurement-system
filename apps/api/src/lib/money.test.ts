import { describe, expect, it } from 'vitest';
import { Prisma } from '../generated/prisma/client.js';
import { lineTotal, moneyString, quantityString, sumAmounts } from './money.js';

describe('money arithmetic', () => {
  it('multiplies exactly and rounds half up to paise', () => {
    expect(moneyString(lineTotal('2.5', '520.00'))).toBe('1300.00');
    expect(moneyString(lineTotal('0.335', '10.00'))).toBe('3.35');
    expect(moneyString(lineTotal('3', '0.10'))).toBe('0.30');
    expect(moneyString(lineTotal('0.125', '0.10'))).toBe('0.01');
  });

  it('adds without float drift', () => {
    const total = sumAmounts([lineTotal('1', '0.10'), lineTotal('1', '0.20')]);
    expect(moneyString(total)).toBe('0.30');
    expect(moneyString(sumAmounts([]))).toBe('0.00');
  });

  it('shows quantities without trailing zeros', () => {
    expect(quantityString(new Prisma.Decimal('2.500'))).toBe('2.5');
    expect(quantityString(new Prisma.Decimal('3.000'))).toBe('3');
  });
});
