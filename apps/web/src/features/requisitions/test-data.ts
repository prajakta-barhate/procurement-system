import type { ApprovalAction, RequisitionDetail, RequisitionSummary } from '@procurement/shared';
import { testUser } from '@/test/render';
import { testItem } from '../items/test-data';
import { testVendor } from '../vendors/test-data';

/** The demo user the page tests act as (same id for every role). */
const owner = testUser('REQUESTER');

export const paper = testItem();
export const sugar = testItem({
  id: '0a5e4f0e-0004-4000-8000-000000000020',
  code: 'ITM-020',
  name: 'Sugar',
  category: 'RAW_MATERIALS',
  unitOfMeasure: 'KG',
  estimatedUnitPrice: '46.00',
});
export const vendor = testVendor();

export function testRequisition(overrides: Partial<RequisitionDetail> = {}): RequisitionDetail {
  return {
    id: '0a5e4f0e-0005-4000-8000-000000000001',
    number: 'PR-2026-0001',
    status: 'DRAFT',
    requester: { id: owner.id, name: owner.name },
    department: owner.department,
    requiredBy: '2026-12-20',
    justification: 'Supplies for the quarterly review',
    totalAmount: '970.25',
    lineCount: 2,
    preferredVendor: { id: vendor.id, code: vendor.code, name: vendor.name, status: 'ACTIVE' },
    createdAt: '2026-12-05T10:00:00.000Z',
    updatedAt: '2026-12-05T10:00:00.000Z',
    submittedAt: null,
    statusChangedAt: '2026-12-05T10:00:00.000Z',
    approvedAt: null,
    needsFinanceApproval: false,
    history: [],
    purchaseOrders: [],
    nextApprovers: {
      step: 'MANAGER',
      users: [{ id: '0a5e4f0e-0002-4000-8000-000000000003', name: 'Kavita Rao' }],
    },
    lines: [
      {
        id: '0a5e4f0e-0006-4000-8000-000000000001',
        item: {
          id: paper.id,
          code: paper.code,
          name: paper.name,
          unitOfMeasure: 'REAM',
          status: 'ACTIVE',
        },
        quantity: '3',
        estimatedUnitPrice: '285.00',
        lineTotal: '855.00',
      },
      {
        id: '0a5e4f0e-0006-4000-8000-000000000002',
        item: {
          id: sugar.id,
          code: sugar.code,
          name: sugar.name,
          unitOfMeasure: 'KG',
          status: 'ACTIVE',
        },
        quantity: '2.5',
        estimatedUnitPrice: '46.10',
        lineTotal: '115.25',
      },
    ],
    allowedActions: ['EDIT', 'SUBMIT', 'CANCEL'],
    ...overrides,
  };
}

export function testRequisitionSummary(
  overrides: Partial<RequisitionSummary> = {},
): RequisitionSummary {
  const {
    justification: _justification,
    lines: _lines,
    allowedActions: _actions,
    history: _history,
    ...summary
  } = testRequisition();
  return { ...summary, ...overrides };
}

/** A history entry: by default the IT manager's approval. */
export function testHistoryEntry(overrides: Partial<ApprovalAction> = {}): ApprovalAction {
  return {
    id: '0a5e4f0e-0007-4000-8000-000000000009',
    number: 'APR-2026-0009',
    action: 'MANAGER_APPROVE',
    fromStatus: 'SUBMITTED',
    toStatus: 'APPROVED',
    actor: {
      id: '0a5e4f0e-0002-4000-8000-000000000003',
      name: 'Kavita Rao',
      role: 'APPROVER_MANAGER',
    },
    comment: null,
    createdAt: '2026-12-05T10:15:00.000Z',
    ...overrides,
  };
}
