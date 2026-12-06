import { BUSINESS_TIME_ZONE } from '@procurement/shared';

// Shown in India time, so a date-only value ("2026-12-16") and a timestamp agree on the day.
const dateFormatter = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: BUSINESS_TIME_ZONE,
});

/** "5 Dec 2026" from an ISO date ("2026-12-05") or date-time string. */
export function formatDate(iso: string): string {
  return dateFormatter.format(new Date(iso));
}

const dateTimeFormatter = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  timeZone: BUSINESS_TIME_ZONE,
});

/** "5 Dec 2026, 3:45 pm" (India time) from an ISO date-time string. */
export function formatDateTime(iso: string): string {
  return dateTimeFormatter.format(new Date(iso));
}

const moneyFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
});

/**
 * "₹1,25,000.00" from an API money string. Intl formats the decimal string exactly,
 * so no float rounding is involved.
 */
export function formatMoney(amount: string): string {
  return moneyFormatter.format(amount as `${number}`);
}

const compactMoneyFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  notation: 'compact',
  maximumFractionDigits: 1,
});

/** "₹32.7L" from an API money string: for headline figures, beside the exact amount. */
export function formatCompactMoney(amount: string): string {
  return compactMoneyFormatter.format(amount as `${number}`);
}
