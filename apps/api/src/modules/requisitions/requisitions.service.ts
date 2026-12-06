import {
  type ApproveInput,
  EDITABLE_REQUISITION_STATUSES,
  type Paginated,
  type RejectInput,
  type RequisitionDetail,
  type RequisitionInput,
  type RequisitionListQuery,
  type RequisitionSummary,
  startOfBusinessDay,
} from '@procurement/shared';
import type { Prisma } from '../../generated/prisma/client.js';
import { nextDocumentNumber } from '../../lib/document-number.js';
import { ConflictError, ForbiddenError, InvalidTransitionError } from '../../lib/errors.js';
import { lineTotal, quantityString, sumAmounts } from '../../lib/money.js';
import { pageMeta, toSkipTake } from '../../lib/pagination.js';
import { withWriteErrors } from '../../lib/prisma-errors.js';
import { prisma } from '../../lib/prisma.js';
import type { AuthUser } from '../users/users.service.js';
import {
  findDetail,
  isoDate,
  requisitionNotFound,
  requisitionSearch,
  summarySelect,
  toDetail,
  toSummary,
} from './requisition-records.js';
import { checkRequisitionReferences } from './requisition-references.js';
import { type TransitionRequest, transitionRequisition } from './requisition-workflow.js';

export const REQUISITION_PREFIX = 'PR';

const DAY_MS = 24 * 60 * 60 * 1000;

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
        ...(to && { lt: new Date(startOfBusinessDay(to).getTime() + DAY_MS) }),
      },
    }),
    ...requisitionSearch(search),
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

export async function getRequisition(id: string, user: AuthUser): Promise<RequisitionDetail> {
  return toDetail(prisma, await findDetail(prisma, id), user);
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
  return toDetail(prisma, row, user);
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
      select: { number: true, requesterId: true },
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
  return toDetail(prisma, row, user);
}

/** Runs one workflow step and returns the requisition as the acting user now sees it. */
async function runTransition(request: TransitionRequest): Promise<RequisitionDetail> {
  const row = await prisma.$transaction(async (tx) => {
    await transitionRequisition(tx, request);
    return findDetail(tx, request.id);
  });
  return toDetail(prisma, row, request.user);
}

/**
 * Submit (or resubmit after a rejection) re-checks everything: at least one line, active
 * items and vendor, date not past. Data may have changed since the draft was saved.
 */
export function submitRequisition(id: string, user: AuthUser): Promise<RequisitionDetail> {
  return runTransition({
    id,
    action: 'SUBMIT',
    user,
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
}

export function cancelRequisition(id: string, user: AuthUser): Promise<RequisitionDetail> {
  return runTransition({ id, action: 'CANCEL', user });
}

/** Approve at the step the requisition is at (manager or finance). */
export function approveRequisition(
  id: string,
  { comment }: ApproveInput,
  user: AuthUser,
): Promise<RequisitionDetail> {
  return runTransition({ id, action: 'APPROVE', user, comment });
}

export function rejectRequisition(
  id: string,
  { comment }: RejectInput,
  user: AuthUser,
): Promise<RequisitionDetail> {
  return runTransition({ id, action: 'REJECT', user, comment });
}
