import {
  APPROVAL_DECISIONS,
  type ActorRefusal,
  REQUISITION_STATUS_LABELS,
  type RequisitionAction,
  type RequisitionStatus,
  actorRefusal,
  resolveRequisitionTransition,
} from '@procurement/shared';
import { env } from '../../config/env.js';
import { Prisma } from '../../generated/prisma/client.js';
import { nextDocumentNumber } from '../../lib/document-number.js';
import { ForbiddenError, InvalidTransitionError, NotFoundError } from '../../lib/errors.js';
import type { AuthUser } from '../users/users.service.js';

/*
 * The only place that changes a requisition's status (CLAUDE.md). It applies the shared
 * transition table and actor rules, updates with the old status in the WHERE clause (so
 * two people acting at once cannot both succeed) and appends the history row in the same
 * transaction.
 */

/** Totals above this need finance approval after the manager (ADR-025). */
export const financeThreshold = new Prisma.Decimal(env.APPROVAL_FINANCE_THRESHOLD);

const ACTION_WORDS: Record<RequisitionAction, { verb: string; done: string }> = {
  SUBMIT: { verb: 'submit', done: 'submitted' },
  CANCEL: { verb: 'cancel', done: 'cancelled' },
  APPROVE: { verb: 'approve', done: 'approved' },
  REJECT: { verb: 'reject', done: 'rejected' },
  CREATE_PO: { verb: 'raise a purchase order for', done: 'ordered' },
  REOPEN: { verb: 'reopen for ordering', done: 'reopened' },
};

function refusalMessage(refusal: ActorRefusal, action: RequisitionAction, number: string) {
  const { verb } = ACTION_WORDS[action];
  switch (refusal) {
    case 'NOT_OWNER':
      return `Only the requester can ${verb} ${number}`;
    case 'OWN_REQUISITION':
      return `You cannot ${verb} your own requisition ${number}`;
    case 'ROLE':
      return action === 'CREATE_PO' || action === 'REOPEN'
        ? `Only a purchase officer or an admin can ${verb} ${number}`
        : `Your role cannot ${verb} ${number} at this approval step`;
    case 'DEPARTMENT':
      return `Only a manager of ${number}'s department (or an admin) can ${verb} it`;
  }
}

/** Timestamps that mark reaching a status. */
function reachedAt(to: RequisitionStatus, now: Date) {
  if (to === 'SUBMITTED') return { submittedAt: now };
  if (to === 'APPROVED') return { approvedAt: now };
  return {};
}

export function isAboveFinanceThreshold(total: Prisma.Decimal): boolean {
  return total.greaterThan(financeThreshold);
}

export interface TransitionRequest {
  id: string;
  action: RequisitionAction;
  user: AuthUser;
  /** Kept in the history; required for a rejection by its input schema. */
  comment?: string | undefined;
  /** Extra checks that must pass before the move, e.g. "has at least one line". */
  check?: (tx: Prisma.TransactionClient) => Promise<void>;
}

export async function transitionRequisition(
  tx: Prisma.TransactionClient,
  { id, action, user, comment, check }: TransitionRequest,
): Promise<void> {
  const requisition = await tx.purchaseRequisition.findUnique({
    where: { id },
    select: {
      status: true,
      requesterId: true,
      departmentId: true,
      number: true,
      totalAmount: true,
    },
  });
  if (!requisition) throw new NotFoundError(`No requisition with id ${id}`);
  const { status: from, number } = requisition;

  // The threshold is applied to the server-computed total at the moment of approval.
  const transition = resolveRequisitionTransition(from, action, {
    aboveThreshold: isAboveFinanceThreshold(requisition.totalAmount),
  });
  if (!transition) {
    const status = REQUISITION_STATUS_LABELS[from].toLowerCase();
    throw new InvalidTransitionError(
      `${number} is ${status} and cannot be ${ACTION_WORDS[action].done}`,
    );
  }
  const refusal = actorRefusal(transition.actor, requisition, user);
  if (refusal) throw new ForbiddenError(refusalMessage(refusal, action, number));

  await check?.(tx);

  const now = new Date();
  const { count } = await tx.purchaseRequisition.updateMany({
    where: { id, status: from },
    data: { status: transition.to, statusChangedAt: now, ...reachedAt(transition.to, now) },
  });
  if (count === 0) {
    throw new InvalidTransitionError(`${number} was changed meanwhile; reload it`);
  }
  const isDecision = APPROVAL_DECISIONS.includes(transition.record);
  await tx.approvalAction.create({
    data: {
      number: isDecision ? await nextDocumentNumber(tx, 'APR', now) : null,
      requisitionId: id,
      actorId: user.id,
      action: transition.record,
      fromStatus: from,
      toStatus: transition.to,
      comment: comment ?? null,
      createdAt: now,
    },
  });
}
