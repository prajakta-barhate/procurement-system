import { describe, expect, it } from 'vitest';
import { moneySchema } from './money.js';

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
