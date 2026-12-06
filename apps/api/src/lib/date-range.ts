import { startOfBusinessDay } from '@procurement/shared';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * A filter on a timestamp for the India dates `from`..`to`, both included ("to" means
 * everything before the next day starts). Undefined when neither is given.
 */
export function timestampBetween(from: string | undefined, to: string | undefined) {
  if (!from && !to) return undefined;
  return {
    ...(from && { gte: startOfBusinessDay(from) }),
    ...(to && { lt: new Date(startOfBusinessDay(to).getTime() + DAY_MS) }),
  };
}

/** A filter on a date-only column for `from`..`to`, both included. */
export function dateBetween(from: string | undefined, to: string | undefined) {
  if (!from && !to) return undefined;
  return { ...(from && { gte: new Date(from) }), ...(to && { lte: new Date(to) }) };
}
