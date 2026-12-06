import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse, mockFetch, pageOf, urlOf } from '@/test/fetch-mock';
import { renderRoutes } from '@/test/render';
import { testVendor } from '../../vendors/test-data';
import { testRequisition, testRequisitionSummary, vendor } from '../../requisitions/test-data';
import { testPurchaseOrder } from '../test-data';
import { PurchaseOrderCreatePage } from './purchase-order-create-page';

// Required far ahead, so it stays a valid delivery date whenever the test runs.
const approved = testRequisition({
  status: 'APPROVED',
  requiredBy: '2099-12-31',
  allowedActions: ['CREATE_PO'],
});

function renderCreate(route: string, role: 'PURCHASE_OFFICER' | 'REQUESTER' = 'PURCHASE_OFFICER') {
  return renderRoutes(
    [
      { path: '/purchase-orders/new', element: <PurchaseOrderCreatePage /> },
      { path: '*', element: <p>Navigated away</p> },
    ],
    { role, route },
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('PurchaseOrderCreatePage', () => {
  it('lists approved requisitions to choose from', async () => {
    const fetchMock = mockFetch(() =>
      jsonResponse(pageOf([testRequisitionSummary({ status: 'APPROVED' })])),
    );
    renderCreate('/purchase-orders/new');

    const order = await screen.findByRole('link', { name: `Order ${approved.number}` });
    expect(order).toHaveAttribute('href', `/purchase-orders/new?requisitionId=${approved.id}`);
    expect(urlOf(fetchMock.mock.calls[0]?.[0])).toContain('status=APPROVED');
  });

  it('prefills the preferred vendor and estimates, and raises the order', async () => {
    const created = testPurchaseOrder();
    const fetchMock = mockFetch((url, init) => {
      if (init?.method === 'POST') return jsonResponse(created, 201);
      if (url.startsWith('/api/vendors')) return jsonResponse(pageOf([testVendor()]));
      return jsonResponse(approved);
    });
    renderCreate(`/purchase-orders/new?requisitionId=${approved.id}`);

    expect(
      await screen.findByRole('heading', { name: `Order ${approved.number}` }),
    ).toBeInTheDocument();
    expect(await screen.findByLabelText('Vendor')).toHaveValue(vendor.id);
    const price = screen.getByLabelText('Agreed unit price, line 1');
    expect(price).toHaveValue('285.00');
    await userEvent.clear(price);
    await userEvent.type(price, '280');
    const table = screen.getByRole('table', { name: `Items to order for ${approved.number}` });
    expect(within(table).getByText('₹955.25')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Raise purchase order' }));

    expect(await screen.findByText('Navigated away')).toBeInTheDocument();
    const post = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST');
    expect(urlOf(post?.[0])).toBe('/api/purchase-orders');
    const body = post?.[1]?.body;
    expect(typeof body === 'string' && JSON.parse(body)).toEqual({
      requisitionId: approved.id,
      vendorId: vendor.id,
      expectedDeliveryDate: approved.requiredBy,
      notes: null,
      lines: [
        { requisitionLineId: approved.lines[0]?.id, unitPrice: '280' },
        { requisitionLineId: approved.lines[1]?.id, unitPrice: '46.10' },
      ],
    });
  });

  it('links to the existing order when the requisition is already ordered', async () => {
    const ordered = testRequisition({
      status: 'PO_CREATED',
      allowedActions: [],
      purchaseOrders: [{ id: testPurchaseOrder().id, number: 'PO-2026-0001', status: 'ISSUED' }],
    });
    mockFetch(() => jsonResponse(ordered));
    renderCreate(`/purchase-orders/new?requisitionId=${ordered.id}`);

    expect(await screen.findByRole('link', { name: 'PO-2026-0001' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Raise purchase order' })).not.toBeInTheDocument();
  });

  it('turns away a requester', () => {
    mockFetch(() => jsonResponse(pageOf([])));
    renderCreate('/purchase-orders/new', 'REQUESTER');
    expect(screen.getByText("You can't raise purchase orders")).toBeInTheDocument();
  });
});
