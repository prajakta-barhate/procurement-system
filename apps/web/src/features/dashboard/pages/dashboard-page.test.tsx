import type { Role } from '@procurement/shared';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse, mockFetch, urlOf } from '@/test/fetch-mock';
import { renderPage } from '@/test/render';
import { testDashboardSummary } from '../test-data';
import { DashboardPage } from './dashboard-page';

function renderDashboard(role: Role = 'REQUESTER', route = '/') {
  return renderPage(<DashboardPage />, { role, path: '/', route });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('DashboardPage', () => {
  it('shows the key figures with their amounts', async () => {
    mockFetch(() => jsonResponse(testDashboardSummary()));
    renderDashboard();

    const awaiting = (await screen.findByRole('heading', { name: 'Awaiting approval' }))
      .parentElement as HTMLElement;
    expect(within(awaiting).getByText('57')).toBeInTheDocument();
    expect(within(awaiting).getByText('₹32,67,031.00 requested')).toBeInTheDocument();
    expect(within(awaiting).getByRole('link', { name: 'See requisitions' })).toHaveAttribute(
      'href',
      '/requisitions?status=SUBMITTED%2CMANAGER_APPROVED',
    );
    const toDeliver = screen.getByRole('heading', { name: 'Still to be delivered' })
      .parentElement as HTMLElement;
    expect(within(toDeliver).getByText('₹1.8L')).toBeInTheDocument();
    expect(within(toDeliver).getByText('₹1,81,350.00 on open orders')).toBeInTheDocument();
  });

  it('sends approvers and purchase officers to where they act', async () => {
    mockFetch(() => jsonResponse(testDashboardSummary()));
    renderDashboard('ADMIN');

    expect(await screen.findByRole('link', { name: 'Open approvals' })).toHaveAttribute(
      'href',
      '/approvals',
    );
    expect(screen.getByRole('link', { name: 'Raise purchase orders' })).toHaveAttribute(
      'href',
      '/purchase-orders/new',
    );
  });

  it('charts counts by status, each linking to its list', async () => {
    mockFetch(() => jsonResponse(testDashboardSummary()));
    renderDashboard();

    const chart = await screen.findByRole('list', { name: 'Requisitions by status' });
    const submitted = within(chart).getByRole('link', { name: /^Submitted:/ });
    expect(submitted).toHaveAccessibleName('Submitted: 42 requisitions, ₹16,75,081.00, 58% of all');
    expect(submitted).toHaveAttribute('href', '/requisitions?status=SUBMITTED');
    expect(within(chart).getAllByRole('listitem')).toHaveLength(7);
    const orders = screen.getByRole('list', { name: 'Purchase orders by status' });
    expect(within(orders).getByRole('link', { name: /^Partly received:/ })).toHaveAttribute(
      'href',
      '/purchase-orders?status=PARTIALLY_RECEIVED',
    );
  });

  it('lists the oldest pending documents with links back to the dashboard', async () => {
    mockFetch(() => jsonResponse(testDashboardSummary()));
    renderDashboard();

    const awaiting = await screen.findByRole('table', { name: 'Waiting longest for approval' });
    expect(within(awaiting).getByRole('link', { name: 'PR-2026-0001' })).toBeInTheDocument();
    expect(within(awaiting).getByText('29 days')).toBeInTheDocument();
    expect(within(awaiting).getByRole('columnheader', { name: 'Requester' })).toBeInTheDocument();
    expect(within(awaiting).getByText('Test REQUESTER')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'See all 57' })).toBeInTheDocument();

    const approved = screen.getByRole('table', { name: 'Approved, waiting for a purchase order' });
    expect(within(approved).getByText('1 day')).toBeInTheDocument();
    expect(within(approved).getByText('Test REQUESTER')).toBeInTheDocument();
    // Every approved requisition is listed, so there is no "See all".
    expect(screen.queryByRole('link', { name: 'See all 1' })).not.toBeInTheDocument();

    const orders = screen.getByRole('table', { name: 'Open purchase orders, due soonest' });
    expect(within(orders).getByText('Overdue')).toBeInTheDocument();
  });

  it('shows an empty table when nothing is pending', async () => {
    const summary = testDashboardSummary();
    mockFetch(() =>
      jsonResponse({
        ...summary,
        awaitingApproval: { count: 0, totalAmount: '0.00', oldest: [] },
      }),
    );
    renderDashboard();

    expect(await screen.findByText('No requisitions awaiting approval')).toBeInTheDocument();
  });

  it('sends the filters to the API and carries them into the links', async () => {
    const fetchMock = mockFetch(() => jsonResponse(testDashboardSummary()));
    renderDashboard('REQUESTER', '/?from=2026-11-01');

    await screen.findByRole('heading', { name: 'Awaiting approval' });
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Department' }), 'IT');

    const departmentId = '0a5e4f0e-0001-4000-8000-0000000000aa';
    const last = urlOf(fetchMock.mock.calls.at(-1)?.[0]);
    expect(last).toBe(`/api/dashboard/summary?from=2026-11-01&departmentId=${departmentId}`);
    expect(await screen.findByRole('link', { name: 'See all 57' })).toHaveAttribute(
      'href',
      `/requisitions?departmentId=${departmentId}&from=2026-11-01&status=SUBMITTED%2CMANAGER_APPROVED`,
    );

    await userEvent.click(screen.getByRole('button', { name: /clear/i }));
    expect(urlOf(fetchMock.mock.calls.at(-1)?.[0])).toBe('/api/dashboard/summary');
  });

  it('shows an error with a retry', async () => {
    mockFetch(() => jsonResponse({ error: { code: 'INTERNAL', message: 'Down' } }, 500));
    renderDashboard();

    expect(
      await screen.findByText('Could not load the dashboard', {}, { timeout: 5000 }),
    ).toBeInTheDocument();
  });
});
