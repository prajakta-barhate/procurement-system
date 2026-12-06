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
