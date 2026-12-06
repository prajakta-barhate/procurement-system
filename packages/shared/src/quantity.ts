import { z } from 'zod';
import type { UnitOfMeasure } from './enums.js';

/*
 * Quantities are NUMERIC(12,3). Units that are counted (nos, boxes, reams…) take whole
 * numbers; measured units (kg, litres, metres) allow up to 3 decimal places.
 */

export const QUANTITY_MAX_DECIMALS = 3;

const MEASURED_UNITS: readonly UnitOfMeasure[] = ['KG', 'LITRE', 'METRE'];

export function allowsFractionalQuantity(unit: UnitOfMeasure): boolean {
  return MEASURED_UNITS.includes(unit);
}

/** "Whole numbers only" or "Up to 3 decimal places", for hints and details pages. */
export function describeQuantityRule(unit: UnitOfMeasure): string {
  return allowsFractionalQuantity(unit)
    ? `Up to ${QUANTITY_MAX_DECIMALS} decimal places, e.g. 2.5`
    : 'Whole numbers only';
}

const QUANTITY_PATTERN = /^\d{1,9}(\.\d{1,3})?$/;
const ZERO_PATTERN = /^0+(\.0+)?$/;
const WHOLE_PATTERN = /^\d+(\.0+)?$/;

/** A positive quantity with up to 3 decimals, as a string (NUMERIC(12,3); never a float). */
export const quantitySchema = z
  .string()
  .trim()
  .regex(QUANTITY_PATTERN, `Enter a quantity with up to ${QUANTITY_MAX_DECIMALS} decimal places`)
  .refine((value) => !ZERO_PATTERN.test(value), 'Enter a quantity above zero');

/** False when a counted unit (nos, box…) gets a fractional quantity such as "2.5". */
export function quantityFitsUnit(quantity: string, unit: UnitOfMeasure): boolean {
  return allowsFractionalQuantity(unit) || WHOLE_PATTERN.test(quantity.trim());
}
