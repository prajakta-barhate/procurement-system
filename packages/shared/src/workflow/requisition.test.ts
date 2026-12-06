import { describe, expect, it } from 'vitest';
import { REQUISITION_STATUSES } from '../enums.js';
import {
  REQUISITION_ACTIONS,
  allowedRequisitionActions,
  isRequisitionEditable,
  nextRequisitionStatus,
} from './requisition.js';

const OWNER = 'owner-id';

describe('requisition workflow', () => {
  it('allows exactly submit and cancel from a draft', () => {
    expect(nextRequisitionStatus('DRAFT', 'SUBMIT')).toBe('SUBMITTED');
    expect(nextRequisitionStatus('DRAFT', 'CANCEL')).toBe('CANCELLED');
  });

  it('refuses every action from every other status', () => {
    for (const status of REQUISITION_STATUSES.filter((s) => s !== 'DRAFT')) {
      for (const action of REQUISITION_ACTIONS) {
        expect(nextRequisitionStatus(status, action), `${status} ${action}`).toBeUndefined();
      }
    }
  });

  it('lets the owner edit only drafts and rejected requisitions', () => {
    expect(REQUISITION_STATUSES.filter(isRequisitionEditable)).toEqual(['DRAFT', 'REJECTED']);
  });

  it('offers the owner edit, submit and cancel on a draft', () => {
    expect(allowedRequisitionActions({ status: 'DRAFT', requesterId: OWNER }, OWNER)).toEqual([
      'EDIT',
      'SUBMIT',
      'CANCEL',
    ]);
  });

  it('offers nothing on a submitted requisition or to someone else', () => {
    expect(allowedRequisitionActions({ status: 'SUBMITTED', requesterId: OWNER }, OWNER)).toEqual(
      [],
    );
    expect(allowedRequisitionActions({ status: 'DRAFT', requesterId: OWNER }, 'other')).toEqual([]);
  });
});
