import { UNIT_OF_MEASURE_LABELS, quantityFitsUnit, todayIsoDate } from '@procurement/shared';
import type { Prisma } from '../../generated/prisma/client.js';
import { ConflictError, ValidationError } from '../../lib/errors.js';

type FieldErrors = Record<string, string[]>;

interface ReferenceCheckInput {
  requiredBy: string;
  preferredVendorId: string | null;
  lines: readonly { itemId: string; quantity: string }[];
}

function details(fieldErrors: FieldErrors) {
  return { formErrors: [], fieldErrors };
}

/** Rules that only depend on the request and today: the date and each quantity's unit. */
function checkDateAndQuantities(
  input: ReferenceCheckInput,
  units: ReadonlyMap<string, Prisma.ItemGetPayload<{ select: { unitOfMeasure: true } }>>,
  now: Date,
): FieldErrors {
  const errors: FieldErrors = {};
  if (input.requiredBy < todayIsoDate(now)) {
    errors['requiredBy'] = ['Choose today or a later date'];
  }
  input.lines.forEach((line, index) => {
    const item = units.get(line.itemId);
    if (item && !quantityFitsUnit(line.quantity, item.unitOfMeasure)) {
      errors[`lines.${index}.quantity`] = [
        `Whole numbers only for ${UNIT_OF_MEASURE_LABELS[item.unitOfMeasure].toLowerCase()}`,
      ];
    }
  });
  return errors;
}

/**
 * Checks what a requisition points at, in one query per table: every item and the
 * preferred vendor must exist and be active, the date must not be past, and quantities
 * must fit the item's unit. Throws 400 for input mistakes, 409 for inactive records.
 */
export async function checkRequisitionReferences(
  tx: Prisma.TransactionClient,
  input: ReferenceCheckInput,
  now: Date = new Date(),
): Promise<void> {
  const itemIds = input.lines.map((line) => line.itemId);
  const [items, vendor] = await Promise.all([
    tx.item.findMany({
      where: { id: { in: itemIds }, deletedAt: null },
      select: { id: true, name: true, status: true, unitOfMeasure: true },
    }),
    input.preferredVendorId
      ? tx.vendor.findFirst({
          where: { id: input.preferredVendorId, deletedAt: null },
          select: { name: true, status: true },
        })
      : null,
  ]);
  const itemsById = new Map(items.map((item) => [item.id, item]));

  const invalid = checkDateAndQuantities(input, itemsById, now);
  if (Object.keys(invalid).length > 0) {
    throw new ValidationError('Some fields need attention', details(invalid));
  }

  const unusable: FieldErrors = {};
  input.lines.forEach((line, index) => {
    const item = itemsById.get(line.itemId);
    if (!item) unusable[`lines.${index}.itemId`] = ['This item no longer exists'];
    else if (item.status !== 'ACTIVE')
      unusable[`lines.${index}.itemId`] = [`${item.name} is inactive`];
  });
  if (input.preferredVendorId && !vendor) {
    unusable['preferredVendorId'] = ['This vendor no longer exists'];
  } else if (vendor && vendor.status !== 'ACTIVE') {
    unusable['preferredVendorId'] = [`${vendor.name} is inactive`];
  }
  if (Object.keys(unusable).length > 0) {
    throw new ConflictError('Inactive or missing items or vendor', details(unusable));
  }
}
