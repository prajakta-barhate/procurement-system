const dateFormatter = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

/** "5 Dec 2026" from an ISO date-time string. */
export function formatDate(iso: string): string {
  return dateFormatter.format(new Date(iso));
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
