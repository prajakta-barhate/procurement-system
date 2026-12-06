import { describe, expect, it } from 'vitest';
import { startOfBusinessDay, todayIsoDate } from './dates.js';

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
