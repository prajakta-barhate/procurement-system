import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse, mockFetch } from '@/test/fetch-mock';
import { renderPage } from '@/test/render';
import { testPurchaseOrder } from '../test-data';
import { PurchaseOrderPrintPage } from './purchase-order-print-page';

function renderPrint(order = testPurchaseOrder()) {
  mockFetch(() => jsonResponse(order));
  return renderPage(<PurchaseOrderPrintPage />, {
    role: 'REQUESTER',
    path: '/purchase-orders/:id/print',
    route: `/purchase-orders/${order.id}/print`,
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('PurchaseOrderPrintPage', () => {
  it('shows the order as the vendor gets it, without receipts', async () => {
    const order = testPurchaseOrder();
    renderPrint(order);

    expect(
      await screen.findByRole('heading', { name: `Purchase order ${order.number}` }),
    ).toBeInTheDocument();
    for (const text of [order.vendor.address, `GSTIN ${order.vendor.gstin}`, 'Net 30 days']) {
      expect(screen.getByText(text)).toBeInTheDocument();
    }
    const table = screen.getByRole('table', { name: `Items on ${order.number}` });
    expect(within(table).getByText('₹970.25')).toBeInTheDocument();
    expect(within(table).queryByText('Still to come')).not.toBeInTheDocument();
  });

  it('opens the browser’s print dialog', async () => {
    const print = vi.fn();
    vi.stubGlobal('print', print);
    renderPrint();

    await userEvent.click(await screen.findByRole('button', { name: 'Print' }));
    expect(print).toHaveBeenCalledOnce();
  });

  it('warns that a cancelled order must not be supplied', async () => {
    renderPrint(testPurchaseOrder({ status: 'CANCELLED', allowedActions: [] }));
    expect(await screen.findByText('This order is cancelled; do not supply.')).toBeInTheDocument();
  });
});
