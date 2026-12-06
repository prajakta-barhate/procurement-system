import { z } from 'zod';

/*
 * Money is NUMERIC(12,2) in the database, Prisma.Decimal in the API and a string in JSON.
 * It is never a JS number, so no float rounding creeps in.
 */

const MONEY_PATTERN = /^\d{1,10}(\.\d{1,2})?$/;
const ZERO_PATTERN = /^0+(\.0+)?$/;

/** A positive rupee amount with up to 2 decimal places, as a string, e.g. "1250.50". */
export const moneySchema = z
  .string()
  .trim()
  .regex(MONEY_PATTERN, 'Enter an amount in rupees with up to 2 decimal places')
  .refine((value) => !ZERO_PATTERN.test(value), 'Enter an amount above zero');
