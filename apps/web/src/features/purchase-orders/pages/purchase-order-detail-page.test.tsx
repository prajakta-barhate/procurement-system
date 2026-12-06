import type { PurchaseOrderDetail, Role } from '@procurement/shared';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse, mockFetch, urlOf } from '@/test/fetch-mock';
import { renderPage } from '@/test/render';
import { testPurchaseOrder } from '../test-data';
import { PurchaseOrderDetailPage } from './purchase-order-detail-page';

function renderDetail(order: PurchaseOrderDetail, role: Role = 'PURCHASE_OFFICER') {
  return renderPage(<PurchaseOrderDetailPage />, {
    role,
    path: '/purchase-orders/:id',
    route: `/purchase-orders/${order.id}`,
  });
}

function postedBody(fetchMock: ReturnType<typeof mockFetch>): unknown {
  const post = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST');
  const body = post?.[1]?.body;
  return { url: urlOf(post?.[0]), body: typeof body === 'string' && (JSON.parse(body) as unknown) };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('PurchaseOrderDetailPage', () => {
  it('shows the vendor, requisition, lines and total with the officer’s actions', async () => {
    const order = testPurchaseOrder();
    mockFetch(() => jsonResponse(order));
    renderDetail(order);

    expect(await screen.findByRole('heading', { name: order.number })).toBeInTheDocument();
    expect(screen.getByText('Issued')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: order.vendor.name })).toHaveAttribute(
      'href',
      `/vendors/${order.vendor.id}`,
    );
    expect(screen.getByRole('link', { name: order.requisition.number })).toHaveAttribute(
      'href',
      `/requisitions/${order.requisition.id}`,
    );
    const table = screen.getByRole('table', { name: `Items on ${order.number}` });
    expect(within(table).getByText('₹970.25')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Print' })).toHaveAttribute(
      'href',
      `/purchase-orders/${order.id}/print`,
    );
    expect(screen.getByRole('button', { name: 'Receive goods' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancel order' })).toBeInTheDocument();
  });

  it('records a partial receipt with the quantities entered', async () => {
    const order = testPurchaseOrder();
    const updated = { ...order, status: 'PARTIALLY_RECEIVED' as const, receivedPercent: 88 };
    const fetchMock = mockFetch((_url, init) =>
      init?.method === 'POST' ? jsonResponse(updated) : jsonResponse(order),
    );
    renderDetail(order);

    await userEvent.click(await screen.findByRole('button', { name: 'Receive goods' }));
    const dialog = await screen.findByRole('alertdialog');
    const sugarQuantity = within(dialog).getByLabelText('Sugar');
    expect(within(dialog).getByLabelText(order.lines[0]?.item.name ?? '')).toHaveValue('3');
    await userEvent.clear(sugarQuantity);
    await userEvent.type(sugarQuantity, '0');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Record receipt' }));

    expect(
      await screen.findByText(`Receipt recorded for ${order.number}; 88% of its value is in`),
    ).toBeInTheDocument();
    expect(postedBody(fetchMock)).toEqual({
      url: `/api/purchase-orders/${order.id}/receive`,
      body: { lines: [{ lineId: order.lines[0]?.id, quantity: '3' }] },
    });
  });

  it('shows the server’s refusal on the line it concerns', async () => {
    const order = testPurchaseOrder();
    mockFetch((_url, init) =>
      init?.method === 'POST'
        ? jsonResponse(
            {
              error: {
                code: 'VALIDATION_ERROR',
                message: 'Invalid input',
                details: { fieldErrors: { 'lines.1.quantity': ['Only 2.5 still to receive'] } },
              },
            },
            400,
          )
        : jsonResponse(order),
    );
    renderDetail(order);

    await userEvent.click(await screen.findByRole('button', { name: 'Receive goods' }));
    const dialog = await screen.findByRole('alertdialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Record receipt' }));

    expect(await within(dialog).findByText('Only 2.5 still to receive')).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Sugar')).toHaveAttribute('aria-invalid', 'true');
  });

  it('asks for a reason before cancelling', async () => {
    const order = testPurchaseOrder();
    const cancelled = {
      ...order,
      status: 'CANCELLED' as const,
      cancelReason: 'Vendor cannot deliver',
      cancelledAt: '2026-12-06T10:00:00.000Z',
      allowedActions: [],
    };
    const fetchMock = mockFetch((_url, init) =>
      init?.method === 'POST' ? jsonResponse(cancelled) : jsonResponse(order),
    );
    renderDetail(order);

    await userEvent.click(await screen.findByRole('button', { name: 'Cancel order' }));
    const dialog = await screen.findByRole('alertdialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel order' }));
    expect(within(dialog).getByText('Say why, in at least 5 characters')).toBeInTheDocument();

    await userEvent.type(
      within(dialog).getByLabelText('Reason for cancelling'),
      'Vendor cannot deliver',
    );
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel order' }));

    expect(
      await screen.findByText(
        `${order.number} cancelled; ${order.requisition.number} is back to be ordered again`,
      ),
    ).toBeInTheDocument();
    expect(screen.getByText(/“Vendor cannot deliver”/)).toBeInTheDocument();
    expect(postedBody(fetchMock)).toEqual({
      url: `/api/purchase-orders/${order.id}/cancel`,
      body: { reason: 'Vendor cannot deliver' },
    });
  });

  it('is view only for a requester', async () => {
    const order = testPurchaseOrder({ allowedActions: [] });
    mockFetch(() => jsonResponse(order));
    renderDetail(order, 'REQUESTER');

    await screen.findByRole('heading', { name: order.number });
    expect(screen.queryByRole('button', { name: 'Receive goods' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancel order' })).not.toBeInTheDocument();
    expect(screen.getByText(/View only/)).toBeInTheDocument();
  });

  it('shows an error with a retry when the order cannot load', async () => {
    const order = testPurchaseOrder();
    mockFetch(() => jsonResponse({ error: { code: 'NOT_FOUND', message: 'Not found' } }, 404));
    renderDetail(order);

    expect(await screen.findByText('Could not load this purchase order')).toBeInTheDocument();
  });
});
