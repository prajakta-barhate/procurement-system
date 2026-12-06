import { describe, expect, it } from 'vitest';
import {
  purchaseOrderCancelSchema,
  purchaseOrderCreateSchema,
  purchaseOrderListQuerySchema,
  purchaseOrderReceiveSchema,
} from './purchase-order.js';

const ID = '0a5e4f0e-0005-4000-8000-000000000001';

describe('purchaseOrderCreateSchema', () => {
  it('accepts an order with optional delivery date and notes left empty', () => {
    expect(
      purchaseOrderCreateSchema.parse({
        requisitionId: ID,
        vendorId: ID,
        expectedDeliveryDate: '',
        notes: '  ',
        lines: [{ requisitionLineId: ID, unitPrice: '12500.5' }],
      }),
    ).toEqual({
      requisitionId: ID,
      vendorId: ID,
      expectedDeliveryDate: undefined,
      notes: null,
      lines: [{ requisitionLineId: ID, unitPrice: '12500.5' }],
    });
  });

  it('needs a vendor, lines and valid prices', () => {
    const result = purchaseOrderCreateSchema.safeParse({
      requisitionId: ID,
      vendorId: '',
      lines: [],
    });
    expect(result.success).toBe(false);
    expect(
      purchaseOrderCreateSchema.safeParse({
        requisitionId: ID,
        vendorId: ID,
        lines: [{ requisitionLineId: ID, unitPrice: '-1' }],
      }).success,
    ).toBe(false);
  });
});

describe('receive and cancel', () => {
  it('needs at least one positive quantity to receive', () => {
    expect(purchaseOrderReceiveSchema.safeParse({ lines: [] }).success).toBe(false);
    expect(
      purchaseOrderReceiveSchema.safeParse({ lines: [{ lineId: ID, quantity: '2.5' }] }).success,
    ).toBe(true);
    expect(
      purchaseOrderReceiveSchema.safeParse({ lines: [{ lineId: ID, quantity: '0' }] }).success,
    ).toBe(false);
  });

  it('needs a reason to cancel', () => {
    expect(purchaseOrderCancelSchema.safeParse({ reason: ' no ' }).success).toBe(false);
    expect(purchaseOrderCancelSchema.parse({ reason: ' Vendor out of stock ' })).toEqual({
      reason: 'Vendor out of stock',
    });
  });
});

describe('purchaseOrderListQuerySchema', () => {
  it('shows the newest orders first and filters by several statuses', () => {
    expect(purchaseOrderListQuerySchema.parse({ status: 'ISSUED,RECEIVED' })).toMatchObject({
      sortBy: 'orderDate',
      sortOrder: 'desc',
      status: ['ISSUED', 'RECEIVED'],
    });
  });
});
