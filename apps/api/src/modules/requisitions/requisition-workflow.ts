import {
  REQUISITION_STATUS_LABELS,
  type RequisitionAction,
  nextRequisitionStatus,
} from '@procurement/shared';
import type { Prisma } from '../../generated/prisma/client.js';
import { ForbiddenError, InvalidTransitionError, NotFoundError } from '../../lib/errors.js';
import type { AuthUser } from '../users/users.service.js';

/*
 * The only place that changes a requisition's status (CLAUDE.md). It applies the shared
 * transition table and updates with the old status in the WHERE clause, so two people
 * acting at once cannot both succeed.
 */

const ACTION_WORDS: Record<RequisitionAction, { verb: string; done: string }> = {
  SUBMIT: { verb: 'submit', done: 'submitted' },
  CANCEL: { verb: 'cancel', done: 'cancelled' },
};

export interface TransitionRequest {
  id: string;
  action: RequisitionAction;
  user: AuthUser;
  /** Extra checks that must pass before the move, e.g. "has at least one line". */
  check?: (tx: Prisma.TransactionClient) => Promise<void>;
  /** Extra columns to set with the new status, e.g. submittedAt. */
  data?: Prisma.PurchaseRequisitionUpdateManyMutationInput;
}

export async function transitionRequisition(
  tx: Prisma.TransactionClient,
  { id, action, user, check, data = {} }: TransitionRequest,
): Promise<void> {
  const requisition = await tx.purchaseRequisition.findUnique({
    where: { id },
    select: { status: true, requesterId: true, number: true },
  });
  if (!requisition) throw new NotFoundError(`No requisition with id ${id}`);
  if (requisition.requesterId !== user.id) {
    throw new ForbiddenError(
      `Only the requester can ${ACTION_WORDS[action].verb} ${requisition.number}`,
    );
  }

  const to = nextRequisitionStatus(requisition.status, action);
  if (!to) {
    const status = REQUISITION_STATUS_LABELS[requisition.status].toLowerCase();
    throw new InvalidTransitionError(
      `${requisition.number} is ${status} and cannot be ${ACTION_WORDS[action].done}`,
    );
  }

  await check?.(tx);

  const { count } = await tx.purchaseRequisition.updateMany({
    where: { id, status: requisition.status },
    data: { ...data, status: to },
  });
  if (count === 0) {
    throw new InvalidTransitionError(`${requisition.number} was changed meanwhile; reload it`);
  }
}
