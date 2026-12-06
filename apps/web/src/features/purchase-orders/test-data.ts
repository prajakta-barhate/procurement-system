import type { PurchaseOrderDetail, PurchaseOrderSummary } from '@procurement/shared';
import { testUser } from '@/test/render';
import { paper, sugar, testRequisition, vendor } from '../requisitions/test-data';

const requisition = testRequisition({ status: 'PO_CREATED', allowedActions: [] });
const officer = testUser('PURCHASE_OFFICER');

/** An issued order for the test requisition: 3 reams and 2.5 kg, nothing received yet. */
export function testPurchaseOrder(
  overrides: Partial<PurchaseOrderDetail> = {},
): PurchaseOrderDetail {
  return {
    id: '0a5e4f0e-0008-4000-8000-000000000001',
    number: 'PO-2026-0001',
    status: 'ISSUED',
    vendor: {
      id: vendor.id,
      code: vendor.code,
      name: vendor.name,
      status: 'ACTIVE',
      email: vendor.email,
      phone: vendor.phone,
      gstin: vendor.gstin,
      address: vendor.address,
      paymentTerms: vendor.paymentTerms,
    },
    requisition: {
      id: requisition.id,
      number: requisition.number,
      requester: requisition.requester,
      justification: requisition.justification,
    },
    department: requisition.department,
    createdBy: { id: officer.id, name: officer.name },
    orderDate: '2026-12-06',
    expectedDeliveryDate: '2026-12-20',
    totalAmount: '970.25',
    lineCount: 2,
    receivedPercent: 0,
    notes: null,
    createdAt: '2026-12-06T09:00:00.000Z',
    receivedAt: null,
    cancelledAt: null,
    cancelReason: null,
    lines: [
      {
        id: '0a5e4f0e-0009-4000-8000-000000000001',
        item: {
          id: paper.id,
          code: paper.code,
          name: paper.name,
          unitOfMeasure: 'REAM',
          status: 'ACTIVE',
        },
        quantity: '3',
        unitPrice: '285.00',
        lineTotal: '855.00',
        receivedQuantity: '0',
        remainingQuantity: '3',
      },
      {
        id: '0a5e4f0e-0009-4000-8000-000000000002',
        item: {
          id: sugar.id,
          code: sugar.code,
          name: sugar.name,
          unitOfMeasure: 'KG',
          status: 'ACTIVE',
        },
        quantity: '2.5',
        unitPrice: '46.10',
        lineTotal: '115.25',
        receivedQuantity: '0',
        remainingQuantity: '2.5',
      },
    ],
    allowedActions: ['RECEIVE', 'CANCEL'],
    ...overrides,
  };
}

export function testPurchaseOrderSummary(
  overrides: Partial<PurchaseOrderSummary> = {},
): PurchaseOrderSummary {
  const {
    id,
    number,
    status,
    vendor: v,
    requisition: pr,
    department,
    orderDate,
  } = testPurchaseOrder();
  return {
    id,
    number,
    status,
    vendor: { id: v.id, code: v.code, name: v.name },
    requisition: { id: pr.id, number: pr.number },
    department,
    orderDate,
    expectedDeliveryDate: '2026-12-20',
    totalAmount: '970.25',
    lineCount: 2,
    receivedPercent: 0,
    createdAt: '2026-12-06T09:00:00.000Z',
    ...overrides,
  };
}
