import { Prisma } from '../generated/prisma/client.js';

/*
 * All money arithmetic happens here, with Prisma.Decimal (decimal.js), never JS numbers.
 * Amounts are rounded half-up to paise.
 */

export function lineTotal(quantity: string, unitPrice: string): Prisma.Decimal {
  return new Prisma.Decimal(quantity)
    .mul(unitPrice)
    .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
}

export function sumAmounts(amounts: readonly Prisma.Decimal[]): Prisma.Decimal {
  return amounts.reduce((total, amount) => total.add(amount), new Prisma.Decimal(0));
}

/** Money as it crosses the wire: a string with exactly 2 decimals. */
export function moneyString(amount: Prisma.Decimal): string {
  return amount.toFixed(2);
}

/** A quantity as it crosses the wire, without trailing zeros ("2.500" → "2.5"). */
export function quantityString(quantity: Prisma.Decimal): string {
  return quantity.toString();
}
