import { describe, expect, it } from 'vitest';
import { PURCHASE_ORDER_STATUSES } from '../enums.js';
import {
  PURCHASE_ORDER_ACTIONS,
  allowedPurchaseOrderActions,
  resolvePurchaseOrderTransition,
} from './purchase-order.js';

const partly = { fullyReceived: false };
const fully = { fullyReceived: true };

describe('purchase order transitions', () => {
  it.each([
    ['ISSUED', partly, 'PARTIALLY_RECEIVED'],
    ['ISSUED', fully, 'RECEIVED'],
    ['PARTIALLY_RECEIVED', partly, 'PARTIALLY_RECEIVED'],
    ['PARTIALLY_RECEIVED', fully, 'RECEIVED'],
  ] as const)('receiving at %s (%j) → %s', (from, received, to) => {
    expect(resolvePurchaseOrderTransition(from, 'RECEIVE', received)).toBe(to);
  });

  it('cancels only an order with nothing received', () => {
    expect(resolvePurchaseOrderTransition('ISSUED', 'CANCEL', partly)).toBe('CANCELLED');
    expect(resolvePurchaseOrderTransition('PARTIALLY_RECEIVED', 'CANCEL', partly)).toBeUndefined();
  });

  it('refuses everything on a received or cancelled order', () => {
    for (const from of ['RECEIVED', 'CANCELLED'] as const) {
      for (const action of PURCHASE_ORDER_ACTIONS) {
        expect(resolvePurchaseOrderTransition(from, action, fully), `${from} ${action}`).toBe(
          undefined,
        );
      }
    }
  });
});

describe('allowedPurchaseOrderActions', () => {
  it.each([
    ['ISSUED', 'PURCHASE_OFFICER', ['RECEIVE', 'CANCEL']],
    ['ISSUED', 'ADMIN', ['RECEIVE', 'CANCEL']],
    ['PARTIALLY_RECEIVED', 'PURCHASE_OFFICER', ['RECEIVE']],
    ['RECEIVED', 'PURCHASE_OFFICER', []],
    ['CANCELLED', 'ADMIN', []],
    ['ISSUED', 'REQUESTER', []],
    ['ISSUED', 'APPROVER_FINANCE', []],
  ] as const)('%s as %s → %j', (status, role, actions) => {
    expect(allowedPurchaseOrderActions(status, role)).toEqual(actions);
  });

  it('covers every status', () => {
    expect(PURCHASE_ORDER_STATUSES).toHaveLength(4);
  });
});
