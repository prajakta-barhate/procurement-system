import { describe, expect, it } from 'vitest';
import { REQUISITION_STATUSES, type RequisitionStatus, type Role } from '../enums.js';
import {
  type ActingUser,
  REQUISITION_ACTIONS,
  type RequisitionAction,
  type RequisitionRef,
  actorRefusal,
  allowedRequisitionActions,
  approvalStepsFor,
  nextApproverStep,
  isRequisitionEditable,
  resolveRequisitionTransition,
} from './requisition.js';

const IT = 'dept-it';
const OPS = 'dept-ops';
const owner: ActingUser = { id: 'priya', role: 'REQUESTER', departmentId: IT };
const user = (role: Role, departmentId = IT): ActingUser => ({ id: role, role, departmentId });
const pr = (status: RequisitionStatus): RequisitionRef => ({
  status,
  requesterId: owner.id,
  departmentId: IT,
});

const below = { aboveThreshold: false };
const above = { aboveThreshold: true };

describe('requisition transitions', () => {
  // Every legal move; everything else must be refused.
  const LEGAL: [RequisitionStatus, RequisitionAction, RequisitionStatus, RequisitionStatus][] = [
    ['DRAFT', 'SUBMIT', 'SUBMITTED', 'SUBMITTED'],
    ['DRAFT', 'CANCEL', 'CANCELLED', 'CANCELLED'],
    ['SUBMITTED', 'APPROVE', 'APPROVED', 'MANAGER_APPROVED'],
    ['SUBMITTED', 'REJECT', 'REJECTED', 'REJECTED'],
    ['MANAGER_APPROVED', 'APPROVE', 'APPROVED', 'APPROVED'],
    ['MANAGER_APPROVED', 'REJECT', 'REJECTED', 'REJECTED'],
    ['REJECTED', 'SUBMIT', 'SUBMITTED', 'SUBMITTED'],
    ['APPROVED', 'CREATE_PO', 'PO_CREATED', 'PO_CREATED'],
    ['PO_CREATED', 'REOPEN', 'APPROVED', 'APPROVED'],
  ];

  it.each(LEGAL)('%s + %s → %s (below threshold), %s (above)', (from, action, low, high) => {
    expect(resolveRequisitionTransition(from, action, below)?.to).toBe(low);
    expect(resolveRequisitionTransition(from, action, above)?.to).toBe(high);
  });

  it('refuses every other move', () => {
    for (const from of REQUISITION_STATUSES) {
      for (const action of REQUISITION_ACTIONS) {
        const legal = LEGAL.some(([f, a]) => f === from && a === action);
        if (legal) continue;
        expect(resolveRequisitionTransition(from, action, above), `${from} ${action}`).toBe(
          undefined,
        );
      }
    }
  });

  it('records who acted and what happened', () => {
    expect(resolveRequisitionTransition('SUBMITTED', 'APPROVE', below)).toMatchObject({
      actor: 'MANAGER',
      record: 'MANAGER_APPROVE',
    });
    expect(resolveRequisitionTransition('MANAGER_APPROVED', 'APPROVE', below)).toMatchObject({
      actor: 'FINANCE',
      record: 'FINANCE_APPROVE',
    });
    expect(resolveRequisitionTransition('REJECTED', 'SUBMIT', below)?.record).toBe('RESUBMIT');
    expect(resolveRequisitionTransition('PO_CREATED', 'REOPEN', below)).toMatchObject({
      actor: 'PURCHASING',
      record: 'PO_CANCEL',
    });
    expect(resolveRequisitionTransition('APPROVED', 'CREATE_PO', below)).toMatchObject({
      actor: 'PURCHASING',
      record: 'PO_CREATE',
    });
  });

  it('lets the owner edit only drafts and rejected requisitions', () => {
    expect(REQUISITION_STATUSES.filter(isRequisitionEditable)).toEqual(['DRAFT', 'REJECTED']);
  });
});

describe('who may act', () => {
  const ref = pr('SUBMITTED');

  it.each([
    ['OWNER', owner, undefined],
    ['OWNER', user('ADMIN'), 'NOT_OWNER'],
    ['MANAGER', user('APPROVER_MANAGER'), undefined],
    ['MANAGER', user('APPROVER_MANAGER', OPS), 'DEPARTMENT'],
    ['MANAGER', user('ADMIN', OPS), undefined],
    ['MANAGER', user('APPROVER_FINANCE'), 'ROLE'],
    ['MANAGER', user('PURCHASE_OFFICER'), 'ROLE'],
    ['FINANCE', user('APPROVER_FINANCE', OPS), undefined],
    ['FINANCE', user('ADMIN'), undefined],
    ['FINANCE', user('APPROVER_MANAGER'), 'ROLE'],
  ] as const)('%s step as %j: %s', (actor, acting, refusal) => {
    expect(actorRefusal(actor, ref, acting)).toBe(refusal);
  });

  it('never lets anyone approve their own requisition, admins included', () => {
    const admin = user('ADMIN');
    const own = { ...ref, requesterId: admin.id };
    expect(actorRefusal('MANAGER', own, admin)).toBe('OWN_REQUISITION');
    expect(actorRefusal('FINANCE', own, admin)).toBe('OWN_REQUISITION');
  });
});

describe('allowedRequisitionActions', () => {
  it.each([
    ['DRAFT', owner, ['EDIT', 'SUBMIT', 'CANCEL']],
    ['REJECTED', owner, ['EDIT', 'SUBMIT']],
    ['SUBMITTED', owner, []],
    ['SUBMITTED', user('APPROVER_MANAGER'), ['APPROVE', 'REJECT']],
    ['SUBMITTED', user('APPROVER_MANAGER', OPS), []],
    ['SUBMITTED', user('APPROVER_FINANCE'), []],
    ['MANAGER_APPROVED', user('APPROVER_FINANCE'), ['APPROVE', 'REJECT']],
    ['MANAGER_APPROVED', user('APPROVER_MANAGER'), []],
    ['MANAGER_APPROVED', user('ADMIN', OPS), ['APPROVE', 'REJECT']],
    ['APPROVED', user('ADMIN'), ['CREATE_PO']],
    ['APPROVED', user('PURCHASE_OFFICER', OPS), ['CREATE_PO']],
    ['APPROVED', user('APPROVER_FINANCE'), []],
    ['APPROVED', owner, []],
    ['PO_CREATED', user('PURCHASE_OFFICER'), []],
    ['DRAFT', user('ADMIN'), []],
  ] as const)('%s as %j → %j', (status, acting, actions) => {
    expect(allowedRequisitionActions(pr(status), acting)).toEqual(actions);
  });
});

describe('approvalStepsFor', () => {
  it.each([
    ['APPROVER_MANAGER', [{ status: 'SUBMITTED', departmentId: IT }]],
    ['APPROVER_FINANCE', [{ status: 'MANAGER_APPROVED' }]],
    ['ADMIN', [{ status: 'SUBMITTED' }, { status: 'MANAGER_APPROVED' }]],
    ['REQUESTER', []],
    ['PURCHASE_OFFICER', []],
  ] as const)('%s → %j', (role, steps) => {
    expect(approvalStepsFor({ role, departmentId: IT })).toEqual(steps);
  });
});

describe('nextApproverStep', () => {
  it.each([
    ['DRAFT', 'MANAGER'],
    ['SUBMITTED', 'MANAGER'],
    ['REJECTED', 'MANAGER'],
    ['MANAGER_APPROVED', 'FINANCE'],
    ['APPROVED', undefined],
    ['CANCELLED', undefined],
    ['PO_CREATED', undefined],
  ] as const)('%s → %s', (status, step) => {
    expect(nextApproverStep(status)).toBe(step);
  });
});
