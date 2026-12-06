import {
  type Paginated,
  type PurchaseOrderCancelInput,
  type PurchaseOrderCreateInput,
  type PurchaseOrderDetail,
  type PurchaseOrderListQuery,
  type PurchaseOrderReceiveInput,
  type PurchaseOrderSummary,
  UNIT_OF_MEASURE_LABELS,
  quantityFitsUnit,
  todayIsoDate,
} from '@procurement/shared';
import { Prisma } from '../../generated/prisma/client.js';
import { dateBetween } from '../../lib/date-range.js';
import { nextDocumentNumber } from '../../lib/document-number.js';
import { ConflictError, NotFoundError, ValidationError } from '../../lib/errors.js';
import { lineTotal, quantityString, sumAmounts } from '../../lib/money.js';
import { pageMeta, toSkipTake } from '../../lib/pagination.js';
import { prisma } from '../../lib/prisma.js';
import { transitionRequisition } from '../requisitions/requisition-workflow.js';
import type { AuthUser } from '../users/users.service.js';
import {
  findDetail,
  purchaseOrderSearch,
  summarySelect,
  toDetail,
  toSummary,
} from './purchase-order-records.js';
import {
  lockPurchaseOrder,
  assertActionAllowed,
  transitionPurchaseOrder,
} from './purchase-order-workflow.js';

export const PURCHASE_ORDER_PREFIX = 'PO';

type FieldErrors = Record<string, string[]>;

function invalid(message: string, fieldErrors: FieldErrors): ValidationError {
  return new ValidationError(message, { formErrors: [], fieldErrors });
}

function listWhere(query: PurchaseOrderListQuery): Prisma.PurchaseOrderWhereInput {
  const { search, status, vendorId, from, to } = query;
  const ordered = dateBetween(from, to);
  return {
    ...(status && { status: { in: status } }),
    ...(vendorId && { vendorId: { in: vendorId } }),
    ...(ordered && { orderDate: ordered }),
    ...purchaseOrderSearch(search),
  };
}

export async function listPurchaseOrders(
  query: PurchaseOrderListQuery,
): Promise<Paginated<PurchaseOrderSummary>> {
  const where = listWhere(query);
  const [total, rows] = await prisma.$transaction([
    prisma.purchaseOrder.count({ where }),
    prisma.purchaseOrder.findMany({
      where,
      select: summarySelect,
      orderBy: [{ [query.sortBy]: query.sortOrder }, { number: query.sortOrder }],
      ...toSkipTake(query),
    }),
  ]);
  return { data: rows.map(toSummary), meta: pageMeta(query, total) };
}

export async function getPurchaseOrder(id: string, user: AuthUser): Promise<PurchaseOrderDetail> {
  return toDetail(await findDetail(prisma, id), user);
}

/** The vendor must exist and be active (409 when inactive: it is valid, just not usable). */
async function checkVendor(tx: Prisma.TransactionClient, vendorId: string): Promise<void> {
  const vendor = await tx.vendor.findFirst({
    where: { id: vendorId, deletedAt: null },
    select: { name: true, status: true },
  });
  if (!vendor) throw invalid('Choose a vendor', { vendorId: ['This vendor does not exist'] });
  if (vendor.status !== 'ACTIVE') {
    throw new ConflictError(`${vendor.name} is inactive; choose an active vendor`, {
      formErrors: [],
      fieldErrors: { vendorId: ['This vendor is inactive'] },
    });
  }
}

interface RequisitionLineRow {
  id: string;
  itemId: string;
  quantity: Prisma.Decimal;
  position: number;
}

/** Every requisition line exactly once, each with its agreed price. */
function orderLines(
  requisitionLines: readonly RequisitionLineRow[],
  input: PurchaseOrderCreateInput,
) {
  const priceOf = new Map(input.lines.map((line) => [line.requisitionLineId, line.unitPrice]));
  const unknown = input.lines.some(
    (line) => !requisitionLines.some((r) => r.id === line.requisitionLineId),
  );
  if (unknown || priceOf.size !== input.lines.length || priceOf.size !== requisitionLines.length) {
    throw invalid('Order every line of the requisition, once each', {
      lines: ['The lines do not match the requisition'],
    });
  }
  return requisitionLines.map((line) => {
    const unitPrice = priceOf.get(line.id) ?? '0';
    const quantity = quantityString(line.quantity);
    return {
      position: line.position,
      requisitionLineId: line.id,
      itemId: line.itemId,
      quantity,
      unitPrice,
      lineTotal: lineTotal(quantity, unitPrice),
    };
  });
}

/**
 * Turns an approved requisition into an order in one transaction: the requisition moves
 * to PO_CREATED through its workflow (status, role and history), the vendor and lines are
 * checked, the PO number is allocated and the order is written. Any failure undoes it all.
 */
export async function createPurchaseOrder(
  input: PurchaseOrderCreateInput,
  user: AuthUser,
): Promise<PurchaseOrderDetail> {
  const now = new Date();
  if (input.expectedDeliveryDate && input.expectedDeliveryDate < todayIsoDate(now)) {
    throw invalid('Check the delivery date', {
      expectedDeliveryDate: ['Choose today or a later date'],
    });
  }
  const id = await prisma.$transaction(async (tx) => {
    const requisition = await tx.purchaseRequisition.findUnique({
      where: { id: input.requisitionId },
      select: {
        lines: {
          orderBy: { position: 'asc' },
          select: { id: true, itemId: true, quantity: true, position: true },
        },
      },
    });
    if (!requisition) throw new NotFoundError(`No requisition with id ${input.requisitionId}`);

    // Checked after the workflow has confirmed the status and the user's role.
    let lines: ReturnType<typeof orderLines> = [];
    await transitionRequisition(tx, {
      id: input.requisitionId,
      action: 'CREATE_PO',
      user,
      check: async (db) => {
        lines = orderLines(requisition.lines, input);
        await checkVendor(db, input.vendorId);
      },
    });

    const created = await tx.purchaseOrder.create({
      data: {
        number: await nextDocumentNumber(tx, PURCHASE_ORDER_PREFIX, now),
        requisitionId: input.requisitionId,
        vendorId: input.vendorId,
        createdById: user.id,
        orderDate: new Date(todayIsoDate(now)),
        expectedDeliveryDate: input.expectedDeliveryDate
          ? new Date(input.expectedDeliveryDate)
          : null,
        notes: input.notes,
        totalAmount: sumAmounts(lines.map((line) => line.lineTotal)),
        lines: { create: lines },
      },
      select: { id: true },
    });
    return created.id;
  });
  return getPurchaseOrder(id, user);
}

/**
 * Records goods that arrived. Each quantity must fit the item's unit and the quantity
 * still to come (400 otherwise); the order becomes partly or fully received.
 */
export async function receivePurchaseOrder(
  id: string,
  input: PurchaseOrderReceiveInput,
  user: AuthUser,
): Promise<PurchaseOrderDetail> {
  await prisma.$transaction(async (tx) => {
    const order = await lockPurchaseOrder(tx, id);
    assertActionAllowed(order, 'RECEIVE');
    const lines = await tx.purchaseOrderLine.findMany({
      where: { purchaseOrderId: id },
      select: {
        id: true,
        quantity: true,
        receivedQuantity: true,
        item: { select: { unitOfMeasure: true } },
      },
    });
    const byId = new Map(lines.map((line) => [line.id, line]));
    const errors: FieldErrors = {};
    const seen = new Set<string>();
    input.lines.forEach((receipt, index) => {
      const line = byId.get(receipt.lineId);
      const field = `lines.${index}.quantity`;
      if (!line || seen.has(receipt.lineId)) {
        errors[`lines.${index}.lineId`] = ['This line is not on the order, or is repeated'];
      } else if (!quantityFitsUnit(receipt.quantity, line.item.unitOfMeasure)) {
        const unit = UNIT_OF_MEASURE_LABELS[line.item.unitOfMeasure].toLowerCase();
        errors[field] = [`Whole numbers only for ${unit}`];
      } else {
        const remaining = line.quantity.sub(line.receivedQuantity);
        if (new Prisma.Decimal(receipt.quantity).greaterThan(remaining)) {
          errors[field] = [`Only ${quantityString(remaining)} still to receive`];
        }
      }
      seen.add(receipt.lineId);
    });
    if (Object.keys(errors).length > 0) throw invalid('Check the received quantities', errors);

    for (const receipt of input.lines) {
      await tx.purchaseOrderLine.update({
        where: { id: receipt.lineId },
        data: { receivedQuantity: { increment: receipt.quantity } },
      });
    }
    const received = new Map(input.lines.map((r) => [r.lineId, new Prisma.Decimal(r.quantity)]));
    const fullyReceived = lines.every((line) =>
      line.receivedQuantity.add(received.get(line.id) ?? 0).greaterThanOrEqualTo(line.quantity),
    );
    await transitionPurchaseOrder(tx, order, 'RECEIVE', { fullyReceived });
  });
  return getPurchaseOrder(id, user);
}

/**
 * Cancels an order before anything arrives, keeping the reason, and sends its requisition
 * back to approved in the same transaction so it can be ordered again.
 */
export async function cancelPurchaseOrder(
  id: string,
  input: PurchaseOrderCancelInput,
  user: AuthUser,
): Promise<PurchaseOrderDetail> {
  await prisma.$transaction(async (tx) => {
    const order = await lockPurchaseOrder(tx, id);
    await transitionPurchaseOrder(tx, order, 'CANCEL', { data: { cancelReason: input.reason } });
    // The need is still approved: the requisition goes back to be ordered again (ADR-030).
    await transitionRequisition(tx, {
      id: order.requisitionId,
      action: 'REOPEN',
      user,
      comment: `${order.number} cancelled: ${input.reason}`,
    });
  });
  return getPurchaseOrder(id, user);
}
