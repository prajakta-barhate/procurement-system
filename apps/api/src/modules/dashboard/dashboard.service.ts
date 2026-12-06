import {
  type ApprovalInboxItem,
  DASHBOARD_LIST_SIZE,
  type DashboardQuery,
  type DashboardSummary,
  OPEN_PURCHASE_ORDER_STATUSES,
  PURCHASE_ORDER_STATUSES,
  REQUISITION_STATUSES,
  type RequisitionStatus,
  businessDaysBetween,
} from '@procurement/shared';
import { Prisma } from '../../generated/prisma/client.js';
import { dateBetween, timestampBetween } from '../../lib/date-range.js';
import { moneyString, sumAmounts } from '../../lib/money.js';
import { prisma } from '../../lib/prisma.js';
import {
  summarySelect as orderSummarySelect,
  toSummary as toOrderSummary,
} from '../purchase-orders/purchase-order-records.js';
import { summarySelect, toSummary } from '../requisitions/requisition-records.js';

const AWAITING_APPROVAL: RequisitionStatus[] = ['SUBMITTED', 'MANAGER_APPROVED'];

interface StatusTotals<S extends string> {
  status: S;
  count: number;
  totalAmount: Prisma.Decimal;
}

function requisitionWhere({ from, to, departmentId }: DashboardQuery) {
  const raised = timestampBetween(from, to);
  return {
    ...(departmentId && { departmentId }),
    ...(raised && { createdAt: raised }),
  } satisfies Prisma.PurchaseRequisitionWhereInput;
}

function orderWhere({ from, to, departmentId }: DashboardQuery) {
  const ordered = dateBetween(from, to);
  return {
    ...(departmentId && { requisition: { departmentId } }),
    ...(ordered && { orderDate: ordered }),
  } satisfies Prisma.PurchaseOrderWhereInput;
}

/** Every status in workflow order, with zeros for those that have no documents. */
function byStatus<S extends string>(
  statuses: readonly S[],
  groups: readonly StatusTotals<S>[],
): StatusTotals<S>[] {
  return statuses.map(
    (status) =>
      groups.find((group) => group.status === status) ?? {
        status,
        count: 0,
        totalAmount: new Prisma.Decimal(0),
      },
  );
}

function totalsOf<S extends string>(rows: readonly StatusTotals<S>[], statuses: readonly S[]) {
  const picked = rows.filter((row) => statuses.includes(row.status));
  return {
    count: picked.reduce((total, row) => total + row.count, 0),
    totalAmount: moneyString(sumAmounts(picked.map((row) => row.totalAmount))),
  };
}

const toWire = <S extends string>({ status, count, totalAmount }: StatusTotals<S>) => ({
  status,
  count,
  totalAmount: moneyString(totalAmount),
});

async function requisitionTotals(query: DashboardQuery) {
  const groups = await prisma.purchaseRequisition.groupBy({
    by: ['status'],
    where: requisitionWhere(query),
    _count: { _all: true },
    _sum: { totalAmount: true },
  });
  return byStatus(
    REQUISITION_STATUSES,
    groups.map((group) => ({
      status: group.status,
      count: group._count._all,
      totalAmount: group._sum.totalAmount ?? new Prisma.Decimal(0),
    })),
  );
}

async function orderTotals(query: DashboardQuery) {
  const groups = await prisma.purchaseOrder.groupBy({
    by: ['status'],
    where: orderWhere(query),
    _count: { _all: true },
    _sum: { totalAmount: true },
  });
  return byStatus(
    PURCHASE_ORDER_STATUSES,
    groups.map((group) => ({
      status: group.status,
      count: group._count._all,
      totalAmount: group._sum.totalAmount ?? new Prisma.Decimal(0),
    })),
  );
}

/** The requisitions that have waited longest in these statuses, with their wait in days. */
async function oldestRequisitions(
  query: DashboardQuery,
  statuses: RequisitionStatus[],
  now: Date,
): Promise<ApprovalInboxItem[]> {
  const rows = await prisma.purchaseRequisition.findMany({
    where: { ...requisitionWhere(query), status: { in: statuses } },
    select: summarySelect,
    orderBy: [{ statusChangedAt: 'asc' }, { id: 'asc' }],
    take: DASHBOARD_LIST_SIZE,
  });
  return rows.map((row) => ({
    ...toSummary(row),
    ageDays: businessDaysBetween(row.statusChangedAt, now),
  }));
}

/** Open orders due soonest (orders without an agreed date last). */
async function oldestOpenOrders(query: DashboardQuery) {
  const rows = await prisma.purchaseOrder.findMany({
    where: { ...orderWhere(query), status: { in: [...OPEN_PURCHASE_ORDER_STATUSES] } },
    select: orderSummarySelect,
    orderBy: [
      { expectedDeliveryDate: { sort: 'asc', nulls: 'last' } },
      { orderDate: 'asc' },
      { id: 'asc' },
    ],
    take: DASHBOARD_LIST_SIZE,
  });
  return rows.map(toOrderSummary);
}

/** What open orders still have to deliver: remaining quantity × price, per line. */
async function valueToReceive(query: DashboardQuery): Promise<string> {
  const lines = await prisma.purchaseOrderLine.findMany({
    where: {
      purchaseOrder: { ...orderWhere(query), status: { in: [...OPEN_PURCHASE_ORDER_STATUSES] } },
    },
    select: { quantity: true, receivedQuantity: true, unitPrice: true },
  });
  return moneyString(
    sumAmounts(
      lines.map((line) =>
        line.quantity
          .sub(line.receivedQuantity)
          .mul(line.unitPrice)
          .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP),
      ),
    ),
  );
}

/**
 * Where purchasing stands: requisitions and orders by status, and what is pending
 * (awaiting approval, approved but not ordered, ordered but not delivered).
 */
export async function dashboardSummary(
  query: DashboardQuery,
  now: Date = new Date(),
): Promise<DashboardSummary> {
  const [requisitions, orders, awaiting, approved, openOrders, toReceive] = await Promise.all([
    requisitionTotals(query),
    orderTotals(query),
    oldestRequisitions(query, AWAITING_APPROVAL, now),
    oldestRequisitions(query, ['APPROVED'], now),
    oldestOpenOrders(query),
    valueToReceive(query),
  ]);
  return {
    requisitionsByStatus: requisitions.map(toWire),
    purchaseOrdersByStatus: orders.map(toWire),
    awaitingApproval: { ...totalsOf(requisitions, AWAITING_APPROVAL), oldest: awaiting },
    approvedWithoutPo: { ...totalsOf(requisitions, ['APPROVED']), oldest: approved },
    openPurchaseOrders: {
      ...totalsOf(orders, OPEN_PURCHASE_ORDER_STATUSES),
      valueToReceive: toReceive,
      oldest: openOrders,
    },
  };
}
