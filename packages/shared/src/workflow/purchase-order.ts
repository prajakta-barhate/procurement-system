import type { PurchaseOrderStatus, Role } from '../enums.js';
import { PURCHASE_ORDER_ROLES, hasRole } from '../permissions.js';

/*
 * The purchase order state machine, defined once. The API changes a status only through
 * these rules (apps/api purchase-order-workflow.ts); the web shows the actions they allow.
 * Creating an order is the requisition's CREATE_PO step (workflow/requisition.ts).
 */

/** POST /purchase-orders/:id/<action in lower case>. */
export const PURCHASE_ORDER_ACTIONS = ['RECEIVE', 'CANCEL'] as const;
export type PurchaseOrderAction = (typeof PURCHASE_ORDER_ACTIONS)[number];

const TRANSITIONS: Partial<
  Record<PurchaseOrderStatus, Partial<Record<PurchaseOrderAction, readonly PurchaseOrderStatus[]>>>
> = {
  ISSUED: {
    RECEIVE: ['PARTIALLY_RECEIVED', 'RECEIVED'],
    // Only while nothing has been received: goods on site cannot be un-ordered.
    CANCEL: ['CANCELLED'],
  },
  PARTIALLY_RECEIVED: { RECEIVE: ['PARTIALLY_RECEIVED', 'RECEIVED'] },
};

/** Where `action` takes an order in `from`; a receipt goes to RECEIVED once all is in. */
export function resolvePurchaseOrderTransition(
  from: PurchaseOrderStatus,
  action: PurchaseOrderAction,
  { fullyReceived }: { fullyReceived: boolean },
): PurchaseOrderStatus | undefined {
  const targets = TRANSITIONS[from]?.[action];
  if (!targets) return undefined;
  if (action !== 'RECEIVE') return targets[0];
  return fullyReceived ? 'RECEIVED' : 'PARTIALLY_RECEIVED';
}

/** Orders still waiting for goods: the dashboard's open orders. */
export const OPEN_PURCHASE_ORDER_STATUSES: readonly PurchaseOrderStatus[] = [
  'ISSUED',
  'PARTIALLY_RECEIVED',
];

/** The actions a user with `role` may take on an order in `status`, as shown on its page. */
export function allowedPurchaseOrderActions(
  status: PurchaseOrderStatus,
  role: Role,
): PurchaseOrderAction[] {
  if (!hasRole(role, PURCHASE_ORDER_ROLES)) return [];
  return PURCHASE_ORDER_ACTIONS.filter((action) => TRANSITIONS[status]?.[action]);
}
