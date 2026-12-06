import { z } from 'zod';

/** Treats an empty form or query value as "not given". */
export const emptyToUndefined = (value: unknown) => (value === '' ? undefined : value);

const MAX_CHOICES = 50;

/** "A,B", ["A","B"] or "A" → ["A","B"] / ["A"], trimmed and without repeats; empty → undefined. */
function toChoices(value: unknown): string[] | undefined {
  if (value === undefined || value === null) return undefined;
  const parts = (Array.isArray(value) ? value : [value]).flatMap((part) => String(part).split(','));
  const choices = [...new Set(parts.map((part) => part.trim()).filter(Boolean))];
  return choices.length > 0 ? choices : undefined;
}

/**
 * A list filter that accepts several values, e.g. `?status=DRAFT,SUBMITTED` (or the key
 * repeated). Every value must be valid; none given means "no filter".
 */
export function multiChoiceSchema<T extends z.ZodType<string>>(choice: T) {
  return z.preprocess(toChoices, z.array(choice).max(MAX_CHOICES).optional());
}

/** Record codes (vendor, item): stored uppercase, unique. */
export const recordCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9-]{3,20}$/, '3–20 letters, digits or hyphens');
