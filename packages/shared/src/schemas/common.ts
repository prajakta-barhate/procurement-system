import { z } from 'zod';

/** Treats an empty form or query value as "not given". */
export const emptyToUndefined = (value: unknown) => (value === '' ? undefined : value);

/** Record codes (vendor, item): stored uppercase, unique. */
export const recordCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9-]{3,20}$/, '3–20 letters, digits or hyphens');
