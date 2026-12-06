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

/** A total the server computed, zero included, always with 2 decimals, e.g. "0.00". */
export const amountSchema = z.string().regex(/^\d+\.\d{2}$/, 'Expected an amount such as 0.00');

const PAISE_PER_RUPEE = 100n;

/** A non-negative decimal string as an integer scaled by 10^decimals, or undefined. */
function toScaled(value: string, decimals: number): bigint | undefined {
  const match = /^(\d+)(?:\.(\d+))?$/.exec(value.trim());
  if (!match) return undefined;
  const [, whole = '', fraction = ''] = match;
  if (fraction.length > decimals) return undefined;
  return BigInt(whole + fraction.padEnd(decimals, '0'));
}

function paiseToMoney(paise: bigint): string {
  const rupees = paise / PAISE_PER_RUPEE;
  const rest = (paise % PAISE_PER_RUPEE).toString().padStart(2, '0');
  return `${rupees.toString()}.${rest}`;
}

/**
 * quantity × unit price, rounded half up to the paisa, e.g. ("2.5", "46.10") → "115.25".
 * Exact (integer arithmetic), for showing an estimate while typing; the API computes the
 * stored totals itself. Undefined while either value is not a valid number yet.
 */
export function estimateLineTotal(quantity: string, unitPrice: string): string | undefined {
  const quantityThousandths = toScaled(quantity, 3);
  const pricePaise = toScaled(unitPrice, 2);
  if (quantityThousandths === undefined || pricePaise === undefined) return undefined;
  return paiseToMoney((quantityThousandths * pricePaise + 500n) / 1000n);
}

/** The sum of 2-decimal money strings, e.g. ["855.00", "115.25"] → "970.25". */
export function addMoney(amounts: readonly string[]): string {
  return paiseToMoney(amounts.reduce((total, amount) => total + (toScaled(amount, 2) ?? 0n), 0n));
}
