import {
  type ApprovalInboxItem,
  type ApprovalRules,
  type ApprovalInboxQuery,
  type Paginated,
  approvalStepsFor,
  businessDaysBetween,
} from '@procurement/shared';
import type { Prisma } from '../../generated/prisma/client.js';
import { pageMeta, toSkipTake } from '../../lib/pagination.js';
import { prisma } from '../../lib/prisma.js';
import {
  requisitionSearch,
  summarySelect,
  toSummary,
} from '../requisitions/requisition-records.js';
import type { AuthUser } from '../users/users.service.js';
import { financeThreshold } from '../requisitions/requisition-workflow.js';
import { moneyString } from '../../lib/money.js';

export function approvalRules(): ApprovalRules {
  return { financeThreshold: moneyString(financeThreshold) };
}

/**
 * Requisitions waiting for `user`: at a step they approve (managers: their department),
 * never their own, narrowed by the list filters.
 */
function inboxWhere(
  query: ApprovalInboxQuery,
  user: AuthUser,
): Prisma.PurchaseRequisitionWhereInput {
  const steps = approvalStepsFor(user);
  const { status, departmentId, search } = query;
  return {
    requesterId: { not: user.id },
    AND: [
      {
        OR: steps.map((step) => ({
          status: step.status,
          ...(step.departmentId && { departmentId: step.departmentId }),
        })),
      },
      ...(status ? [{ status: { in: status } }] : []),
      ...(departmentId ? [{ departmentId: { in: departmentId } }] : []),
      requisitionSearch(search),
    ],
  };
}

export async function listInbox(
  query: ApprovalInboxQuery,
  user: AuthUser,
  now: Date = new Date(),
): Promise<Paginated<ApprovalInboxItem>> {
  // No approval step means nothing to show (OR over no steps would match everything).
  if (approvalStepsFor(user).length === 0) {
    return { data: [], meta: pageMeta(query, 0) };
  }
  const where = inboxWhere(query, user);
  const [total, rows] = await prisma.$transaction([
    prisma.purchaseRequisition.count({ where }),
    prisma.purchaseRequisition.findMany({
      where,
      select: summarySelect,
      orderBy: [{ [query.sortBy]: query.sortOrder }, { id: 'asc' }],
      ...toSkipTake(query),
    }),
  ]);
  return {
    data: rows.map((row) => ({
      ...toSummary(row),
      ageDays: businessDaysBetween(row.statusChangedAt, now),
    })),
    meta: pageMeta(query, total),
  };
}
