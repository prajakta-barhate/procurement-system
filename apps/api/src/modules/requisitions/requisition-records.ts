import {
  type RequisitionDetail,
  type RequisitionSummary,
  allowedRequisitionActions,
} from '@procurement/shared';
import type { Prisma } from '../../generated/prisma/client.js';
import { NotFoundError } from '../../lib/errors.js';
import { moneyString, quantityString } from '../../lib/money.js';
import { containsText, searchConditions } from '../../lib/search.js';
import type { AuthUser } from '../users/users.service.js';
import { isAboveFinanceThreshold } from './requisition-workflow.js';

/*
 * How requisitions are read and shaped for the API, shared by the requisition endpoints
 * and the approval inbox.
 */

// Lists read only these columns and count lines in the same query (no N+1).
export const summarySelect = {
  id: true,
  number: true,
  status: true,
  requiredBy: true,
  totalAmount: true,
  createdAt: true,
  updatedAt: true,
  submittedAt: true,
  statusChangedAt: true,
  approvedAt: true,
  requester: { select: { id: true, name: true } },
  department: { select: { id: true, code: true, name: true } },
  preferredVendor: { select: { id: true, code: true, name: true } },
  _count: { select: { lines: true } },
} satisfies Prisma.PurchaseRequisitionSelect;

const detailSelect = {
  ...summarySelect,
  requesterId: true,
  departmentId: true,
  justification: true,
  preferredVendor: { select: { id: true, code: true, name: true, status: true } },
  lines: {
    orderBy: { position: 'asc' },
    select: {
      id: true,
      quantity: true,
      estimatedUnitPrice: true,
      lineTotal: true,
      item: { select: { id: true, code: true, name: true, unitOfMeasure: true, status: true } },
    },
  },
  history: {
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: {
      id: true,
      action: true,
      fromStatus: true,
      toStatus: true,
      comment: true,
      createdAt: true,
      actor: { select: { id: true, name: true, role: true } },
    },
  },
} satisfies Prisma.PurchaseRequisitionSelect;

export type SummaryRow = Prisma.PurchaseRequisitionGetPayload<{ select: typeof summarySelect }>;
export type DetailRow = Prisma.PurchaseRequisitionGetPayload<{ select: typeof detailSelect }>;

export const isoDate = (date: Date) => date.toISOString().slice(0, 10);

export function toSummary({
  _count,
  totalAmount,
  requiredBy,
  ...row
}: SummaryRow): RequisitionSummary {
  return {
    ...row,
    requiredBy: isoDate(requiredBy),
    totalAmount: moneyString(totalAmount),
    lineCount: _count.lines,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    submittedAt: row.submittedAt?.toISOString() ?? null,
    statusChangedAt: row.statusChangedAt.toISOString(),
    approvedAt: row.approvedAt?.toISOString() ?? null,
  };
}

export function toDetail(row: DetailRow, user: AuthUser): RequisitionDetail {
  const { requesterId, departmentId, justification, lines, preferredVendor, history } = row;
  return {
    ...toSummary(row),
    justification,
    preferredVendor,
    lines: lines.map((line) => ({
      id: line.id,
      item: line.item,
      quantity: quantityString(line.quantity),
      estimatedUnitPrice: moneyString(line.estimatedUnitPrice),
      lineTotal: moneyString(line.lineTotal),
    })),
    allowedActions: allowedRequisitionActions(
      { status: row.status, requesterId, departmentId },
      user,
    ),
    needsFinanceApproval: isAboveFinanceThreshold(row.totalAmount),
    history: history.map(({ createdAt, ...action }) => ({
      ...action,
      createdAt: createdAt.toISOString(),
    })),
  };
}

export function requisitionNotFound(id: string): NotFoundError {
  return new NotFoundError(`No requisition with id ${id}`);
}

export async function findDetail(db: Prisma.TransactionClient, id: string): Promise<DetailRow> {
  const row = await db.purchaseRequisition.findUnique({ where: { id }, select: detailSelect });
  if (!row) throw requisitionNotFound(id);
  return row;
}

const SEARCH_FIELDS = ['number', 'justification'] as const;

/** Search by number, justification or requester name. */
export function requisitionSearch(
  search: string | undefined,
): Prisma.PurchaseRequisitionWhereInput {
  if (!search) return {};
  return {
    OR: [...searchConditions(SEARCH_FIELDS, search), { requester: { name: containsText(search) } }],
  };
}
