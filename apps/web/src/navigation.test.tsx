import type { ApprovalInboxItem } from '@procurement/shared';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppLayout } from '@/components/layout/app-layout';
import { ApprovalInboxPage } from '@/features/approvals/pages/approval-inbox-page';
import { ItemDetailPage } from '@/features/items/pages/item-detail-page';
import { testItem } from '@/features/items/test-data';
import { RequisitionDetailPage } from '@/features/requisitions/pages/requisition-detail-page';
import { paper, testRequisition, testRequisitionSummary } from '@/features/requisitions/test-data';
import { jsonResponse, mockFetch, pageOf, urlOf } from '@/test/fetch-mock';
import { renderRoutes } from '@/test/render';

const requisition = testRequisition({ status: 'SUBMITTED', allowedActions: ['APPROVE', 'REJECT'] });
const row: ApprovalInboxItem = {
  ...testRequisitionSummary({
    id: requisition.id,
    number: requisition.number,
    status: 'SUBMITTED',
  }),
  ageDays: 2,
};

function renderApp(route: string) {
  mockFetch((url) => {
    const path = urlOf(url);
    if (path.includes('/api/approvals/inbox')) return jsonResponse(pageOf([row]));
    if (path.includes('/api/approvals/rules'))
      return jsonResponse({ financeThreshold: '50000.00' });
    if (path.includes('/api/requisitions/')) return jsonResponse(requisition);
    return jsonResponse(testItem({ id: paper.id }));
  });
  renderRoutes(
    [
      {
        path: '/',
        element: <AppLayout />,
        children: [
          { path: 'approvals', element: <ApprovalInboxPage /> },
          { path: 'requisitions/:id', element: <RequisitionDetailPage /> },
          { path: 'items/:id', element: <ItemDetailPage /> },
        ],
      },
    ],
    { role: 'APPROVER_MANAGER', route },
  );
}

const activeSection = () =>
  within(screen.getByRole('navigation', { name: 'Main' }))
    .getAllByRole('link')
    .find((link) => link.getAttribute('aria-current') === 'page')?.textContent;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('navigation between sections', () => {
  it('returns from a requisition and its item to the approvals it was opened from', async () => {
    renderApp('/approvals?search=chairs');

    await userEvent.click(await screen.findByRole('link', { name: requisition.number }));
    const backToApprovals = await screen.findByRole('link', { name: 'Back to approvals' });
    expect(activeSection()).toBe('Approvals');

    await userEvent.click(screen.getByRole('link', { name: paper.name }));
    expect(
      await screen.findByRole('link', { name: `Back to ${requisition.number}` }),
    ).toBeInTheDocument();
    expect(activeSection()).toBe('Approvals');

    await userEvent.click(screen.getByRole('link', { name: `Back to ${requisition.number}` }));
    expect(await screen.findByRole('link', { name: 'Back to approvals' })).toBeInTheDocument();
    expect(backToApprovals).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('link', { name: 'Back to approvals' }));
    expect(await screen.findByRole('heading', { name: 'Approvals' })).toBeInTheDocument();
    expect(screen.getByRole('searchbox')).toHaveValue('chairs');
  });

  it('falls back to the section list when a page is opened directly', async () => {
    renderApp(`/requisitions/${requisition.id}`);

    expect(await screen.findByRole('link', { name: 'All requisitions' })).toHaveAttribute(
      'href',
      '/requisitions',
    );
    expect(activeSection()).toBe('Requisitions');
  });
});
