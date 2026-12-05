const dateFormatter = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

/** "5 Dec 2026" from an ISO date-time string. */
export function formatDate(iso: string): string {
  return dateFormatter.format(new Date(iso));
}
