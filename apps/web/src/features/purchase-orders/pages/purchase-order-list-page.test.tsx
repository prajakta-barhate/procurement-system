import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse, mockFetch, pageOf, urlOf } from '@/test/fetch-mock';
import { testVendor } from '../../vendors/test-data';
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

  it('offers inactive vendors in the vendor filter too', async () => {
    const active = testVendor();
    const inactive = testVendor({
      id: '0a5e4f0e-0003-4000-8000-000000000099',
      name: 'Old Traders',
      status: 'INACTIVE',
    });
    const fetchMock = mockFetch((url) =>
      url.startsWith('/api/vendors')
        ? jsonResponse(pageOf([active, inactive]))
        : jsonResponse(pageOf([testPurchaseOrderSummary()])),
    );
    renderList('PURCHASE_OFFICER');

    await userEvent.click(await screen.findByRole('button', { name: 'Filter Vendor' }));
    expect(
      await screen.findByRole('checkbox', { name: 'Old Traders (inactive)' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: active.name })).toBeInTheDocument();
    const vendorCall = fetchMock.mock.calls.find(([input]) =>
      urlOf(input).startsWith('/api/vendors'),
    );
    expect(urlOf(vendorCall?.[0])).not.toContain('status=');
  });
});
