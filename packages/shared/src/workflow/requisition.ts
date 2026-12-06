import type { ApprovalActionType, RequisitionStatus, Role } from '../enums.js';
import {
  FINANCE_APPROVER_ROLES,
  MANAGER_APPROVER_ROLES,
  PURCHASE_ORDER_ROLES,
  hasRole,
} from '../permissions.js';

/*
 * The requisition state machine, defined once. The API changes a status only through
 * these rules (apps/api requisition-workflow.ts); the web shows the actions they allow.
 */

/**
 * The workflow steps. Each is POST /requisitions/:id/<action in lower case>, except two
 * that follow its purchase order in the same transaction: CREATE_PO (POST
 * /purchase-orders) and REOPEN (cancelling that order, so it can be ordered again).
 */
export const REQUISITION_ACTIONS = [
  'SUBMIT',
  'CANCEL',
  'APPROVE',
  'REJECT',
  'CREATE_PO',
  'REOPEN',
] as const;
export type RequisitionAction = (typeof REQUISITION_ACTIONS)[number];

/** Who takes a step: the requester, the approver of that step, or purchasing. */
export type RequisitionActor = 'OWNER' | 'MANAGER' | 'FINANCE' | 'PURCHASING';

export interface RequisitionTransition {
  to: RequisitionStatus;
  actor: RequisitionActor;
  /** What the history records. */
  record: ApprovalActionType;
}

interface TransitionRule extends RequisitionTransition {
  /** Where a manager approval goes when the total is above the finance threshold. */
  toAboveThreshold?: RequisitionStatus;
}

const TRANSITIONS: Partial<
  Record<RequisitionStatus, Partial<Record<RequisitionAction, TransitionRule>>>
> = {
  DRAFT: {
    SUBMIT: { to: 'SUBMITTED', actor: 'OWNER', record: 'SUBMIT' },
    CANCEL: { to: 'CANCELLED', actor: 'OWNER', record: 'CANCEL' },
  },
  SUBMITTED: {
    APPROVE: {
      to: 'APPROVED',
      toAboveThreshold: 'MANAGER_APPROVED',
      actor: 'MANAGER',
      record: 'MANAGER_APPROVE',
    },
    REJECT: { to: 'REJECTED', actor: 'MANAGER', record: 'REJECT' },
  },
  MANAGER_APPROVED: {
    APPROVE: { to: 'APPROVED', actor: 'FINANCE', record: 'FINANCE_APPROVE' },
    REJECT: { to: 'REJECTED', actor: 'FINANCE', record: 'REJECT' },
  },
  REJECTED: {
    SUBMIT: { to: 'SUBMITTED', actor: 'OWNER', record: 'RESUBMIT' },
  },
  APPROVED: {
    CREATE_PO: { to: 'PO_CREATED', actor: 'PURCHASING', record: 'PO_CREATE' },
  },
  PO_CREATED: {
    REOPEN: { to: 'APPROVED', actor: 'PURCHASING', record: 'PO_CANCEL' },
  },
};

/**
 * The move an action makes from `from`, or undefined if the table does not allow it.
 * `aboveThreshold`: the total is above the finance threshold (decided by the API).
 */
export function resolveRequisitionTransition(
  from: RequisitionStatus,
  action: RequisitionAction,
  { aboveThreshold }: { aboveThreshold: boolean },
): RequisitionTransition | undefined {
  const rule = TRANSITIONS[from]?.[action];
  if (!rule) return undefined;
  const { toAboveThreshold, ...transition } = rule;
  return aboveThreshold && toAboveThreshold ? { ...transition, to: toAboveThreshold } : transition;
}

/** Statuses in which the owner may still change the requisition. */
export const EDITABLE_REQUISITION_STATUSES: readonly RequisitionStatus[] = ['DRAFT', 'REJECTED'];

export function isRequisitionEditable(status: RequisitionStatus): boolean {
  return EDITABLE_REQUISITION_STATUSES.includes(status);
}

/** Statuses waiting for an approver. */
export const AWAITING_APPROVAL_STATUSES: readonly RequisitionStatus[] = [
  'SUBMITTED',
  'MANAGER_APPROVED',
];

export interface RequisitionRef {
  status: RequisitionStatus;
  requesterId: string;
  departmentId: string;
}

export interface ActingUser {
  id: string;
  role: Role;
  departmentId: string;
}

/** Why a user may not take a step, or undefined if they may. */
export type ActorRefusal = 'NOT_OWNER' | 'OWN_REQUISITION' | 'ROLE' | 'DEPARTMENT';

export function actorRefusal(
  actor: RequisitionActor,
  requisition: Omit<RequisitionRef, 'status'>,
  user: ActingUser,
): ActorRefusal | undefined {
  const isOwner = requisition.requesterId === user.id;
  if (actor === 'OWNER') return isOwner ? undefined : 'NOT_OWNER';
  // Ordering is not a decision about the need, so an admin may order their own requisition.
  if (actor === 'PURCHASING') return hasRole(user.role, PURCHASE_ORDER_ROLES) ? undefined : 'ROLE';
  // Nobody approves or rejects their own requisition, admins included.
  if (isOwner) return 'OWN_REQUISITION';
  const roles = actor === 'MANAGER' ? MANAGER_APPROVER_ROLES : FINANCE_APPROVER_ROLES;
  if (!hasRole(user.role, roles)) return 'ROLE';
  // Managers approve their own department's requisitions; admins any department.
  if (
    actor === 'MANAGER' &&
    user.role !== 'ADMIN' &&
    requisition.departmentId !== user.departmentId
  ) {
    return 'DEPARTMENT';
  }
  return undefined;
}

export interface ApprovalStep {
  status: RequisitionStatus;
  /** Only this department's requisitions; undefined for every department. */
  departmentId?: string;
}

/**
 * The approval steps `user` acts at, from the same table and rules as above: what their
 * approval inbox holds (minus their own requisitions).
 */
export function approvalStepsFor(user: Omit<ActingUser, 'id'>): ApprovalStep[] {
  const steps: ApprovalStep[] = [];
  for (const [status, rules] of Object.entries(TRANSITIONS) as [
    RequisitionStatus,
    Partial<Record<RequisitionAction, TransitionRule>>,
  ][]) {
    const actor = rules.APPROVE?.actor;
    if (actor !== 'MANAGER' && actor !== 'FINANCE') continue;
    // Asking about someone else's requisition in the user's own department.
    const refusal = actorRefusal(
      actor,
      { requesterId: '', departmentId: user.departmentId },
      { ...user, id: 'approver' },
    );
    if (refusal) continue;
    const scopedToDepartment = actor === 'MANAGER' && user.role !== 'ADMIN';
    steps.push(scopedToDepartment ? { status, departmentId: user.departmentId } : { status });
  }
  return steps;
}

export type ApproverStep = Extract<RequisitionActor, 'MANAGER' | 'FINANCE'>;

/**
 * Who approves a requisition in `status` next: the step it waits at, or, for a draft or a
 * rejected one, the step it reaches once (re)submitted. Undefined when no approval is ahead.
 */
export function nextApproverStep(status: RequisitionStatus): ApproverStep | undefined {
  const submitted = TRANSITIONS[status]?.SUBMIT?.to ?? status;
  const actor = TRANSITIONS[submitted]?.APPROVE?.actor;
  return actor === 'MANAGER' || actor === 'FINANCE' ? actor : undefined;
}

/**
 * Everything a user can do to a requisition, as shown on its page. REOPEN is not among
 * them: it happens only by cancelling the requisition's order.
 */
export const REQUISITION_USER_ACTIONS = [
  'EDIT',
  'SUBMIT',
  'CANCEL',
  'APPROVE',
  'REJECT',
  'CREATE_PO',
] as const satisfies readonly ('EDIT' | RequisitionAction)[];
export type RequisitionUserAction = (typeof REQUISITION_USER_ACTIONS)[number];

/** The actions `user` may take now. */
export function allowedRequisitionActions(
  requisition: RequisitionRef,
  user: ActingUser,
): RequisitionUserAction[] {
  const actions: RequisitionUserAction[] = [];
  if (isRequisitionEditable(requisition.status) && requisition.requesterId === user.id) {
    actions.push('EDIT');
  }
  for (const action of REQUISITION_USER_ACTIONS) {
    if (action === 'EDIT') continue;
    // The threshold changes only where an approval leads, not who may give it.
    const transition = resolveRequisitionTransition(requisition.status, action, {
      aboveThreshold: false,
    });
    if (transition && !actorRefusal(transition.actor, requisition, user)) actions.push(action);
  }
  return actions;
}
