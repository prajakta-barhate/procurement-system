import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse, mockFetch, pageOf } from '@/test/fetch-mock';
import { renderPage } from '@/test/render';
import { testPurchaseOrderSummary } from '../test-data';
import { PurchaseOrderListPage } from './purchase-order-list-page';

function renderList(role: 'PURCHASE_OFFICER' | 'REQUESTER') {
  return renderPage(<PurchaseOrderListPage />, {
    role,
    path: '/purchase-orders',
    route: '/purchase-orders',
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('PurchaseOrderListPage', () => {
  it('lists orders with vendor, requisition, total and received share', async () => {
    const po = testPurchaseOrderSummary({ status: 'PARTIALLY_RECEIVED', receivedPercent: 63 });
    mockFetch((url) =>
      url.startsWith('/api/vendors') ? jsonResponse(pageOf([])) : jsonResponse(pageOf([po])),
    );
    renderList('PURCHASE_OFFICER');

    expect(await screen.findByRole('link', { name: po.number })).toHaveAttribute(
      'href',
      `/purchase-orders/${po.id}`,
    );
    expect(screen.getByRole('link', { name: po.requisition.number })).toBeInTheDocument();
    for (const text of [po.vendor.name, '₹970.25', '63%', 'Partly received']) {
      expect(screen.getByText(text)).toBeInTheDocument();
    }
    expect(screen.getByRole('link', { name: 'New purchase order' })).toBeInTheDocument();
  });

  it('shows the empty state and no create button to a requester', async () => {
    mockFetch(() => jsonResponse(pageOf([])));
    renderList('REQUESTER');

    expect(await screen.findByText('No purchase orders yet')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'New purchase order' })).not.toBeInTheDocument();
  });
});
