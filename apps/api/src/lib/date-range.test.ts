import { describe, expect, it } from 'vitest';
import { dateBetween, timestampBetween } from './date-range.js';

describe('timestampBetween', () => {
  it('is undefined without dates', () => {
    expect(timestampBetween(undefined, undefined)).toBeUndefined();
  });

  it('covers whole India days, the end day included', () => {
    expect(timestampBetween('2026-12-01', '2026-12-02')).toEqual({
      gte: new Date('2026-11-30T18:30:00.000Z'),
      lt: new Date('2026-12-02T18:30:00.000Z'),
    });
  });

  it('takes one end alone', () => {
    expect(timestampBetween('2026-12-01', undefined)).toEqual({
      gte: new Date('2026-11-30T18:30:00.000Z'),
    });
  });
});

describe('dateBetween', () => {
  it('is undefined without dates', () => {
    expect(dateBetween(undefined, undefined)).toBeUndefined();
  });

  it('includes both ends', () => {
    expect(dateBetween('2026-12-01', '2026-12-02')).toEqual({
      gte: new Date('2026-12-01'),
      lte: new Date('2026-12-02'),
    });
  });

  it('takes one end alone', () => {
    expect(dateBetween(undefined, '2026-12-02')).toEqual({ lte: new Date('2026-12-02') });
  });
});
