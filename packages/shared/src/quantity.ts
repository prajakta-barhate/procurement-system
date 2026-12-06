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
