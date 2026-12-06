import type { DashboardSummary } from '@procurement/shared';
import { testPurchaseOrderSummary } from '../purchase-orders/test-data';
import { testRequisitionSummary } from '../requisitions/test-data';

/** Figures like the seed's, with one row in each pending table. */
export function testDashboardSummary(overrides: Partial<DashboardSummary> = {}): DashboardSummary {
  return {
    requisitionsByStatus: [
      { status: 'DRAFT', count: 3, totalAmount: '169130.00' },
      { status: 'SUBMITTED', count: 42, totalAmount: '1675081.00' },
      { status: 'MANAGER_APPROVED', count: 15, totalAmount: '1591950.00' },
      { status: 'APPROVED', count: 3, totalAmount: '132200.00' },
      { status: 'REJECTED', count: 2, totalAmount: '79900.00' },
      { status: 'PO_CREATED', count: 8, totalAmount: '363340.00' },
      { status: 'CANCELLED', count: 0, totalAmount: '0.00' },
    ],
    purchaseOrdersByStatus: [
      { status: 'ISSUED', count: 3, totalAmount: '131250.00' },
      { status: 'PARTIALLY_RECEIVED', count: 2, totalAmount: '154000.00' },
      { status: 'RECEIVED', count: 2, totalAmount: '56490.00' },
      { status: 'CANCELLED', count: 1, totalAmount: '21600.00' },
    ],
    awaitingApproval: {
      count: 57,
      totalAmount: '3267031.00',
      oldest: [{ ...testRequisitionSummary({ status: 'SUBMITTED' }), ageDays: 29 }],
    },
    approvedWithoutPo: {
      count: 1,
      totalAmount: '132200.00',
      oldest: [
        {
          ...testRequisitionSummary({
            id: '0a5e4f0e-0005-4000-8000-000000000002',
            number: 'PR-2026-0005',
            status: 'APPROVED',
          }),
          ageDays: 1,
        },
      ],
    },
    openPurchaseOrders: {
      count: 5,
      totalAmount: '285250.00',
      valueToReceive: '181350.00',
      oldest: [testPurchaseOrderSummary({ expectedDeliveryDate: '2026-11-09' })],
    },
    ...overrides,
  };
}
