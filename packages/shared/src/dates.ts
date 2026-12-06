import { z } from 'zod';

/** Business dates (e.g. "required by") are calendar days in India. */
export const BUSINESS_TIME_ZONE = 'Asia/Kolkata';

const isoDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: BUSINESS_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Today's date in India as YYYY-MM-DD. Pass `now` in tests. */
export function todayIsoDate(now: Date = new Date()): string {
  return isoDateFormatter.format(now);
}

/** The instant a business day starts, e.g. "2026-12-06" → 2026-12-05T18:30:00Z. */
export function startOfBusinessDay(isoDate: string): Date {
  return new Date(`${isoDate}T00:00:00+05:30`);
}

/** A calendar date as YYYY-MM-DD. */
export const isoDateSchema = z.iso.date({ error: 'Enter a date' });

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Whole calendar days in India from `from` to `to`, e.g. 23:00 to 01:00 the next day is 1.
 * Used for "waiting for N days".
 */
export function businessDaysBetween(from: Date, to: Date): number {
  return Math.round((Date.parse(todayIsoDate(to)) - Date.parse(todayIsoDate(from))) / DAY_MS);
}
