import type { Role } from '@procurement/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse, mockFetch, pageOf, urlOf } from '@/test/fetch-mock';
import { renderPage } from '@/test/render';
import { testRequisitionSummary } from '../test-data';
import { RequisitionListPage } from './requisition-list-page';

function renderList(role: Role, route = '/requisitions') {
  return renderPage(<RequisitionListPage />, { role, path: '/requisitions', route });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('RequisitionListPage', () => {
  it('lists requisitions with requester, total and status', async () => {
    const pr = testRequisitionSummary({ status: 'SUBMITTED' });
    mockFetch(() => jsonResponse(pageOf([pr])));
    renderList('PURCHASE_OFFICER');

    const link = await screen.findByRole('link', { name: pr.number });
    expect(link).toHaveAttribute('href', `/requisitions/${pr.id}`);
    const cells = within(link.closest('tr') as HTMLElement);
    expect(cells.getByText(pr.requester.name)).toBeInTheDocument();
    expect(cells.getByText('₹970.25')).toBeInTheDocument();
    expect(cells.getByText('Submitted')).toBeInTheDocument();
    expect(cells.getByText('20 Dec 2026')).toBeInTheDocument();
  });

  it('filters by requester, department and status in the headers, and dates on top', async () => {
    const fetchMock = mockFetch(() => jsonResponse(pageOf([testRequisitionSummary()])));
    renderList('REQUESTER');
    await screen.findByRole('link', { name: 'PR-2026-0001' });
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Filter Requester' }));
    await user.click(screen.getByRole('checkbox', { name: 'Test REQUESTER (you)' }));
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Filter Department' }));
    await user.click(screen.getByRole('checkbox', { name: 'IT' }));
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Filter Status' }));
    await user.click(screen.getByRole('checkbox', { name: 'Draft' }));
    await user.click(screen.getByRole('checkbox', { name: 'Submitted' }));
    await user.keyboard('{Escape}');
    await user.type(screen.getByLabelText('Raised from'), '2026-12-01');

    await waitFor(() => {
      const url = urlOf(fetchMock.mock.lastCall?.[0]);
      expect(url).toContain('requesterId=0a5e4f0e-0002-4000-8000-0000000000aa');
      expect(url).toContain('departmentId=0a5e4f0e-0001-4000-8000-0000000000aa');
      expect(url).toContain('status=DRAFT%2CSUBMITTED');
      expect(url).toContain('from=2026-12-01');
    });
  });

  it('sorts by total on request', async () => {
    const fetchMock = mockFetch(() => jsonResponse(pageOf([testRequisitionSummary()])));
    renderList('REQUESTER');
    await screen.findByRole('link', { name: 'PR-2026-0001' });

    await userEvent.click(screen.getByRole('button', { name: 'Est. total' }));

    await waitFor(() => {
      expect(urlOf(fetchMock.mock.lastCall?.[0])).toContain('sortBy=totalAmount&sortOrder=asc');
    });
  });

  it('suggests clearing filters when nothing matches', async () => {
    mockFetch(() => jsonResponse(pageOf([])));
    renderList('REQUESTER', '/requisitions?status=REJECTED');

    expect(await screen.findByText('No requisitions match')).toBeInTheDocument();
  });

  it('shows an error with retry', async () => {
    mockFetch(() =>
      jsonResponse({ error: { code: 'INTERNAL_ERROR', message: 'Server unavailable' } }, 500),
    );
    renderList('REQUESTER');

    expect(await screen.findByRole('alert')).toHaveTextContent('Server unavailable');
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it.each([
    ['REQUESTER', true],
    ['ADMIN', true],
    ['PURCHASE_OFFICER', false],
    ['APPROVER_MANAGER', false],
  ] as const)('as %s offers a new requisition: %s', async (role, canCreate) => {
    mockFetch(() => jsonResponse(pageOf([testRequisitionSummary()])));
    renderList(role);
    await screen.findByRole('link', { name: 'PR-2026-0001' });

    expect(screen.queryByRole('link', { name: 'New requisition' }) !== null).toBe(canCreate);
    expect(screen.queryByText(/View only/) !== null).toBe(!canCreate);
  });
});
