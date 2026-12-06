import type { RequisitionStatus } from '../enums.js';

/*
 * The requisition state machine, defined once. The API changes a status only through
 * these rules (apps/api requisition-workflow.ts); the web shows the actions they allow.
 * Step 5 covers draft, submit and cancel; approvals extend the table in Step 6.
 */

export const REQUISITION_ACTIONS = ['SUBMIT', 'CANCEL'] as const;
export type RequisitionAction = (typeof REQUISITION_ACTIONS)[number];

const TRANSITIONS: Partial<
  Record<RequisitionStatus, Partial<Record<RequisitionAction, RequisitionStatus>>>
> = {
  DRAFT: { SUBMIT: 'SUBMITTED', CANCEL: 'CANCELLED' },
};

/** The status an action leads to from `from`, or undefined if the move is not allowed. */
export function nextRequisitionStatus(
  from: RequisitionStatus,
  action: RequisitionAction,
): RequisitionStatus | undefined {
  return TRANSITIONS[from]?.[action];
}

/** Statuses in which the owner may still change the requisition. */
export const EDITABLE_REQUISITION_STATUSES: readonly RequisitionStatus[] = ['DRAFT', 'REJECTED'];

export function isRequisitionEditable(status: RequisitionStatus): boolean {
  return EDITABLE_REQUISITION_STATUSES.includes(status);
}

/** Everything a user can do to a requisition, as shown on its page. */
export const REQUISITION_USER_ACTIONS = ['EDIT', ...REQUISITION_ACTIONS] as const;
export type RequisitionUserAction = (typeof REQUISITION_USER_ACTIONS)[number];

interface RequisitionRef {
  status: RequisitionStatus;
  requesterId: string;
}

/** The actions `userId` may take now. Only the owner may edit, submit or cancel. */
export function allowedRequisitionActions(
  requisition: RequisitionRef,
  userId: string,
): RequisitionUserAction[] {
  if (requisition.requesterId !== userId) return [];
  const actions: RequisitionUserAction[] = [];
  if (isRequisitionEditable(requisition.status)) actions.push('EDIT');
  for (const action of REQUISITION_ACTIONS) {
    if (nextRequisitionStatus(requisition.status, action)) actions.push(action);
  }
  return actions;
}
