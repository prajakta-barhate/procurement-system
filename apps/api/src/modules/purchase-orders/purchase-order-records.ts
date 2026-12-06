import {
  type PurchaseOrderDetail,
  type PurchaseOrderSummary,
  allowedPurchaseOrderActions,
} from '@procurement/shared';
import { Prisma } from '../../generated/prisma/client.js';
import { NotFoundError } from '../../lib/errors.js';
import { moneyString, quantityString } from '../../lib/money.js';
import { containsText, searchConditions } from '../../lib/search.js';
import type { AuthUser } from '../users/users.service.js';

/* How purchase orders are read and shaped for the API (lists, details and the dashboard). */

const codedRef = { select: { id: true, code: true, name: true } } as const;

// Lists read the lines' quantities and prices too, in the same query, for the received share.
export const summarySelect = {
  id: true,
  number: true,
  status: true,
  orderDate: true,
  expectedDeliveryDate: true,
  totalAmount: true,
  createdAt: true,
  vendor: codedRef,
  requisition: { select: { id: true, number: true, department: codedRef } },
  lines: { select: { quantity: true, receivedQuantity: true, unitPrice: true } },
} satisfies Prisma.PurchaseOrderSelect;

const detailSelect = {
  ...summarySelect,
  notes: true,
  receivedAt: true,
  cancelledAt: true,
  cancelReason: true,
  vendor: {
    select: {
      id: true,
      code: true,
      name: true,
      status: true,
      email: true,
      phone: true,
      gstin: true,
      address: true,
      paymentTerms: true,
    },
  },
  requisition: {
    select: {
      id: true,
      number: true,
      justification: true,
      department: codedRef,
      requester: { select: { id: true, name: true } },
    },
  },
  createdBy: { select: { id: true, name: true } },
  lines: {
    orderBy: { position: 'asc' },
    select: {
      id: true,
      quantity: true,
      unitPrice: true,
      lineTotal: true,
      receivedQuantity: true,
      item: { select: { id: true, code: true, name: true, unitOfMeasure: true, status: true } },
    },
  },
} satisfies Prisma.PurchaseOrderSelect;

type SummaryRow = Prisma.PurchaseOrderGetPayload<{ select: typeof summarySelect }>;
type DetailRow = Prisma.PurchaseOrderGetPayload<{ select: typeof detailSelect }>;
type QuantityLine = SummaryRow['lines'][number];

const isoDate = (date: Date) => date.toISOString().slice(0, 10);

/** The share of the ordered value received so far, rounded down to a whole percent. */
export function receivedPercent(lines: readonly QuantityLine[]): number {
  let ordered = new Prisma.Decimal(0);
  let received = new Prisma.Decimal(0);
  for (const line of lines) {
    ordered = ordered.add(line.quantity.mul(line.unitPrice));
    received = received.add(
      Prisma.Decimal.min(line.receivedQuantity, line.quantity).mul(line.unitPrice),
    );
  }
  if (ordered.isZero()) return 0;
  return received.div(ordered).mul(100).floor().toNumber();
}

export function toSummary(row: SummaryRow): PurchaseOrderSummary {
  const { requisition, lines, ...order } = row;
  return {
    id: order.id,
    number: order.number,
    status: order.status,
    vendor: { id: order.vendor.id, code: order.vendor.code, name: order.vendor.name },
    requisition: { id: requisition.id, number: requisition.number },
    department: requisition.department,
    orderDate: isoDate(order.orderDate),
    expectedDeliveryDate: order.expectedDeliveryDate ? isoDate(order.expectedDeliveryDate) : null,
    totalAmount: moneyString(order.totalAmount),
    lineCount: lines.length,
    receivedPercent: receivedPercent(lines),
    createdAt: order.createdAt.toISOString(),
  };
}

export function toDetail(row: DetailRow, user: AuthUser): PurchaseOrderDetail {
  const { requisition, vendor, lines } = row;
  return {
    ...toSummary(row),
    vendor,
    requisition: {
      id: requisition.id,
      number: requisition.number,
      requester: requisition.requester,
      justification: requisition.justification,
    },
    createdBy: row.createdBy,
    notes: row.notes,
    lines: lines.map((line) => ({
      id: line.id,
      item: line.item,
      quantity: quantityString(line.quantity),
      unitPrice: moneyString(line.unitPrice),
      lineTotal: moneyString(line.lineTotal),
      receivedQuantity: quantityString(line.receivedQuantity),
      remainingQuantity: quantityString(
        Prisma.Decimal.max(line.quantity.sub(line.receivedQuantity), 0),
      ),
    })),
    receivedAt: row.receivedAt?.toISOString() ?? null,
    cancelledAt: row.cancelledAt?.toISOString() ?? null,
    cancelReason: row.cancelReason,
    allowedActions: allowedPurchaseOrderActions(row.status, user.role),
  };
}

export function purchaseOrderNotFound(id: string): NotFoundError {
  return new NotFoundError(`No purchase order with id ${id}`);
}

export async function findDetail(db: Prisma.TransactionClient, id: string): Promise<DetailRow> {
  const row = await db.purchaseOrder.findUnique({ where: { id }, select: detailSelect });
  if (!row) throw purchaseOrderNotFound(id);
  return row;
}

/** Search by order number, vendor name or requisition number. */
export function purchaseOrderSearch(search: string | undefined): Prisma.PurchaseOrderWhereInput {
  if (!search) return {};
  return {
    OR: [
      ...searchConditions(['number'] as const, search),
      { vendor: { name: containsText(search) } },
      { requisition: { number: containsText(search) } },
    ],
  };
}
