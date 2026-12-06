import { describe, expect, it } from 'vitest';
import { businessDaysBetween, startOfBusinessDay, todayIsoDate } from './dates.js';

describe('business dates (India)', () => {
  it('uses the Indian calendar day, not UTC', () => {
    // 20:00 UTC on 5 Dec is already 01:30 on 6 Dec in India.
    expect(todayIsoDate(new Date('2026-12-05T20:00:00Z'))).toBe('2026-12-06');
    expect(todayIsoDate(new Date('2026-12-05T10:00:00Z'))).toBe('2026-12-05');
  });

  it('finds the instant a business day starts', () => {
    expect(startOfBusinessDay('2026-12-06').toISOString()).toBe('2026-12-05T18:30:00.000Z');
  });
});

describe('businessDaysBetween', () => {
  it('counts calendar days in India, not 24-hour periods', () => {
    // 22:00 and 01:00 next day, India time.
    expect(
      businessDaysBetween(new Date('2026-12-05T16:30:00Z'), new Date('2026-12-05T19:30:00Z')),
    ).toBe(1);
    expect(
      businessDaysBetween(new Date('2026-12-01T05:00:00Z'), new Date('2026-12-06T04:00:00Z')),
    ).toBe(5);
    expect(
      businessDaysBetween(new Date('2026-12-06T04:00:00Z'), new Date('2026-12-06T10:00:00Z')),
    ).toBe(0);
  });
});
