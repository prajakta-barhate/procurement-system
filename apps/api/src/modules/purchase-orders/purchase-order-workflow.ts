import {
  PURCHASE_ORDER_STATUS_LABELS,
  type PurchaseOrderAction,
  type PurchaseOrderStatus,
  resolvePurchaseOrderTransition,
} from '@procurement/shared';
import type { Prisma } from '../../generated/prisma/client.js';
import { InvalidTransitionError } from '../../lib/errors.js';
import { purchaseOrderNotFound } from './purchase-order-records.js';

/*
 * The only place that changes a purchase order's status (CLAUDE.md). The order row is
 * locked first (SELECT … FOR UPDATE), so two receipts at once are applied one after the
 * other and can never together receive more than was ordered.
 */

const ACTION_DONE: Record<PurchaseOrderAction, string> = {
  RECEIVE: 'received against',
  CANCEL: 'cancelled',
};

export interface LockedOrder {
  id: string;
  number: string;
  requisitionId: string;
  status: PurchaseOrderStatus;
}

/** Locks the order for the rest of the transaction and returns its current state. */
export async function lockPurchaseOrder(
  tx: Prisma.TransactionClient,
  id: string,
): Promise<LockedOrder> {
  const [row] = await tx.$queryRaw<LockedOrder[]>`
    SELECT "id", "number", "requisitionId", "status"::text AS "status"
    FROM "purchase_orders" WHERE "id" = ${id}::uuid FOR UPDATE`;
  if (!row) throw purchaseOrderNotFound(id);
  return row;
}

/** Fails with 409 unless the table allows `action` from the order's current status. */
export function assertActionAllowed(order: LockedOrder, action: PurchaseOrderAction): void {
  if (!resolvePurchaseOrderTransition(order.status, action, { fullyReceived: false })) {
    const status = PURCHASE_ORDER_STATUS_LABELS[order.status].toLowerCase();
    throw new InvalidTransitionError(
      `${order.number} is ${status} and cannot be ${ACTION_DONE[action]}`,
    );
  }
}

/**
 * Moves a locked order on: after a receipt (to partly or fully received) or a cancel.
 * Extra columns (receivedAt, the cancel reason) are written with the status.
 */
export async function transitionPurchaseOrder(
  tx: Prisma.TransactionClient,
  order: LockedOrder,
  action: PurchaseOrderAction,
  {
    fullyReceived = false,
    data = {},
  }: { fullyReceived?: boolean; data?: Prisma.PurchaseOrderUpdateInput },
): Promise<PurchaseOrderStatus> {
  assertActionAllowed(order, action);
  const to = resolvePurchaseOrderTransition(order.status, action, { fullyReceived });
  if (!to) throw new InvalidTransitionError(`${order.number} cannot be ${ACTION_DONE[action]}`);
  const now = new Date();
  await tx.purchaseOrder.update({
    where: { id: order.id },
    data: {
      ...data,
      status: to,
      statusChangedAt: now,
      ...(to === 'RECEIVED' && { receivedAt: now }),
      ...(to === 'CANCELLED' && { cancelledAt: now }),
    },
  });
  return to;
}
