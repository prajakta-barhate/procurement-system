import {
  EDITABLE_REQUISITION_STATUSES,
  type Paginated,
  type RequisitionDetail,
  type RequisitionInput,
  type RequisitionListQuery,
  type RequisitionSummary,
  allowedRequisitionActions,
  startOfBusinessDay,
} from '@procurement/shared';
import type { Prisma } from '../../generated/prisma/client.js';
import { nextDocumentNumber } from '../../lib/document-number.js';
import {
  ConflictError,
  ForbiddenError,
  InvalidTransitionError,
  NotFoundError,
} from '../../lib/errors.js';
import { lineTotal, moneyString, quantityString, sumAmounts } from '../../lib/money.js';
import { pageMeta, toSkipTake } from '../../lib/pagination.js';
import { withWriteErrors } from '../../lib/prisma-errors.js';
import { prisma } from '../../lib/prisma.js';
import { containsText, searchConditions } from '../../lib/search.js';
import type { AuthUser } from '../users/users.service.js';
import { checkRequisitionReferences } from './requisition-references.js';
import { transitionRequisition } from './requisition-workflow.js';

export const REQUISITION_PREFIX = 'PR';

// Lists read only these columns and count lines in the same query (no N+1).
const summarySelect = {
  id: true,
  number: true,
  status: true,
  requiredBy: true,
  totalAmount: true,
  createdAt: true,
  updatedAt: true,
  submittedAt: true,
  requester: { select: { id: true, name: true } },
  department: { select: { id: true, code: true, name: true } },
  preferredVendor: { select: { id: true, code: true, name: true } },
  _count: { select: { lines: true } },
} satisfies Prisma.PurchaseRequisitionSelect;

const detailSelect = {
  ...summarySelect,
  requesterId: true,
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
} satisfies Prisma.PurchaseRequisitionSelect;

type SummaryRow = Prisma.PurchaseRequisitionGetPayload<{ select: typeof summarySelect }>;
type DetailRow = Prisma.PurchaseRequisitionGetPayload<{ select: typeof detailSelect }>;

const isoDate = (date: Date) => date.toISOString().slice(0, 10);

function toSummary({ _count, totalAmount, requiredBy, ...row }: SummaryRow): RequisitionSummary {
  return {
    ...row,
    requiredBy: isoDate(requiredBy),
    totalAmount: moneyString(totalAmount),
    lineCount: _count.lines,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    submittedAt: row.submittedAt?.toISOString() ?? null,
  };
}

function toDetail(row: DetailRow, user: AuthUser): RequisitionDetail {
  const { requesterId, justification, lines, preferredVendor } = row;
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
    allowedActions: allowedRequisitionActions({ status: row.status, requesterId }, user.id),
  };
}

const SEARCH_FIELDS = ['number', 'justification'] as const;

function listWhere(query: RequisitionListQuery): Prisma.PurchaseRequisitionWhereInput {
  const { search, status, departmentId, requesterId, from, to } = query;
  return {
    ...(status && { status: { in: status } }),
    ...(departmentId && { departmentId: { in: departmentId } }),
    ...(requesterId && { requesterId: { in: requesterId } }),
    ...((from ?? to) && {
      createdAt: {
        ...(from && { gte: startOfBusinessDay(from) }),
        // "to" is inclusive: everything before the next day starts.
        ...(to && { lt: new Date(startOfBusinessDay(to).getTime() + 24 * 60 * 60 * 1000) }),
      },
    }),
    ...(search && {
      OR: [
        ...searchConditions(SEARCH_FIELDS, search),
        { requester: { name: containsText(search) } },
      ],
    }),
  };
}

export async function listRequisitions(
  query: RequisitionListQuery,
): Promise<Paginated<RequisitionSummary>> {
  const where = listWhere(query);
  const [total, rows] = await prisma.$transaction([
    prisma.purchaseRequisition.count({ where }),
    prisma.purchaseRequisition.findMany({
      where,
      select: summarySelect,
      orderBy: [{ [query.sortBy]: query.sortOrder }, { id: 'asc' }],
      ...toSkipTake(query),
    }),
  ]);
  return { data: rows.map(toSummary), meta: pageMeta(query, total) };
}

function requisitionNotFound(id: string): NotFoundError {
  return new NotFoundError(`No requisition with id ${id}`);
}

async function findDetail(db: Prisma.TransactionClient, id: string): Promise<DetailRow> {
  const row = await db.purchaseRequisition.findUnique({ where: { id }, select: detailSelect });
  if (!row) throw requisitionNotFound(id);
  return row;
}

export async function getRequisition(id: string, user: AuthUser): Promise<RequisitionDetail> {
  return toDetail(await findDetail(prisma, id), user);
}

/** Lines with server-computed totals, in the order they were entered. */
function buildLines(lines: RequisitionInput['lines']) {
  const built = lines.map((line, position) => ({
    position,
    itemId: line.itemId,
    quantity: line.quantity,
    estimatedUnitPrice: line.estimatedUnitPrice,
    lineTotal: lineTotal(line.quantity, line.estimatedUnitPrice),
  }));
  return { lines: built, totalAmount: sumAmounts(built.map((line) => line.lineTotal)) };
}

function headerData(input: RequisitionInput) {
  return {
    requiredBy: new Date(input.requiredBy),
    justification: input.justification,
    preferredVendorId: input.preferredVendorId,
  };
}

export async function createRequisition(
  input: RequisitionInput,
  user: AuthUser,
): Promise<RequisitionDetail> {
  const row = await prisma.$transaction(async (tx) => {
    await checkRequisitionReferences(tx, input);
    const { lines, totalAmount } = buildLines(input.lines);
    const created = await tx.purchaseRequisition.create({
      data: {
        ...headerData(input),
        number: await nextDocumentNumber(tx, REQUISITION_PREFIX),
        requesterId: user.id,
        departmentId: user.departmentId,
        totalAmount,
        lines: { create: lines },
      },
      select: { id: true },
    });
    return findDetail(tx, created.id);
  });
  return toDetail(row, user);
}

/** Replaces the header and all lines. Only the owner, and only while draft or rejected. */
export async function updateRequisition(
  id: string,
  input: RequisitionInput,
  user: AuthUser,
): Promise<RequisitionDetail> {
  const row = await prisma.$transaction(async (tx) => {
    const current = await tx.purchaseRequisition.findUnique({
      where: { id },
      select: { number: true, requesterId: true, status: true },
    });
    if (!current) throw requisitionNotFound(id);
    if (current.requesterId !== user.id) {
      throw new ForbiddenError(`Only the requester can edit ${current.number}`);
    }

    await checkRequisitionReferences(tx, input);
    const { lines, totalAmount } = buildLines(input.lines);
    const notEditable = () =>
      new InvalidTransitionError(`${current.number} can only be edited while draft or rejected`);

    // The status filter makes the check and the write one statement.
    await withWriteErrors(
      tx.purchaseRequisition.update({
        where: { id, status: { in: [...EDITABLE_REQUISITION_STATUSES] } },
        data: {
          ...headerData(input),
          totalAmount,
          lines: { deleteMany: {}, create: lines },
        },
      }),
      { onNotFound: notEditable },
    );
    return findDetail(tx, id);
  });
  return toDetail(row, user);
}

/** Submit re-checks everything: at least one line, active items and vendor, date not past. */
export async function submitRequisition(id: string, user: AuthUser): Promise<RequisitionDetail> {
  const row = await prisma.$transaction(async (tx) => {
    await transitionRequisition(tx, {
      id,
      action: 'SUBMIT',
      user,
      data: { submittedAt: new Date() },
      check: async (db) => {
        const current = await findDetail(db, id);
        if (current.lines.length === 0) {
          throw new ConflictError(`Add at least one line before submitting ${current.number}`);
        }
        await checkRequisitionReferences(db, {
          requiredBy: isoDate(current.requiredBy),
          preferredVendorId: current.preferredVendor?.id ?? null,
          lines: current.lines.map((line) => ({
            itemId: line.item.id,
            quantity: quantityString(line.quantity),
          })),
        });
      },
    });
    return findDetail(tx, id);
  });
  return toDetail(row, user);
}

export async function cancelRequisition(id: string, user: AuthUser): Promise<RequisitionDetail> {
  const row = await prisma.$transaction(async (tx) => {
    await transitionRequisition(tx, { id, action: 'CANCEL', user });
    return findDetail(tx, id);
  });
  return toDetail(row, user);
}
