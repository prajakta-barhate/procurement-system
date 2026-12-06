import type { ApprovalInboxItem, Role } from '@procurement/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse, mockFetch, pageOf, urlOf } from '@/test/fetch-mock';
import { renderPage } from '@/test/render';
import {
  testHistoryEntry,
  testRequisition,
  testRequisitionSummary,
} from '@/features/requisitions/test-data';
import { ApprovalInboxPage } from './approval-inbox-page';

function inboxItem(overrides: Partial<ApprovalInboxItem> = {}): ApprovalInboxItem {
  return {
    ...testRequisitionSummary({
      status: 'SUBMITTED',
      requester: { id: '0a5e4f0e-0002-4000-8000-000000000002', name: 'Arjun' },
    }),
    ageDays: 3,
    ...overrides,
  };
}

function renderInbox(role: Role, route = '/approvals') {
  return renderPage(<ApprovalInboxPage />, { role, path: '/approvals', route });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ApprovalInboxPage', () => {
  it('lists what waits for approval, with the step and days waited', async () => {
    const row = inboxItem();
    const fetchMock = mockFetch(() => jsonResponse(pageOf([row])));
    renderInbox('APPROVER_MANAGER');

    const link = await screen.findByRole('link', { name: row.number });
    const cells = within(link.closest('tr') as HTMLElement);
    expect(cells.getByText('Arjun')).toBeInTheDocument();
    expect(cells.getByText('Manager approval')).toBeInTheDocument();
    expect(cells.getByText('3 days')).toBeInTheDocument();
    expect(urlOf(fetchMock.mock.calls[0]?.[0])).toContain('/api/approvals/inbox');
  });

  it('approves from the row and confirms on the page', async () => {
    const row = inboxItem();
    const approved = testRequisition({
      status: 'APPROVED',
      allowedActions: [],
      history: [testHistoryEntry()],
      nextApprovers: null,
    });
    mockFetch((_url, init) =>
      init?.method === 'POST' ? jsonResponse(approved) : jsonResponse(pageOf([row])),
    );
    renderInbox('APPROVER_MANAGER');

    await userEvent.click(await screen.findByRole('button', { name: `Approve ${row.number}` }));
    const dialog = await screen.findByRole('alertdialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Approve' }));

    expect(
      await screen.findByText(`${approved.number} approved (APR-2026-0009)`),
    ).toBeInTheDocument();
  });

  it('offers step and department filters only to those who see several', async () => {
    mockFetch(() => jsonResponse(pageOf([inboxItem()])));
    const { unmount } = renderInbox('APPROVER_MANAGER');
    await screen.findByRole('link', { name: 'PR-2026-0001' });
    expect(screen.queryByRole('button', { name: /Filter Department/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Filter Step/ })).not.toBeInTheDocument();
    unmount();

    const fetchMock = mockFetch(() => jsonResponse(pageOf([inboxItem()])));
    renderInbox('ADMIN');
    await screen.findByRole('link', { name: 'PR-2026-0001' });
    await userEvent.click(screen.getByRole('button', { name: 'Filter Step' }));
    await userEvent.click(screen.getByRole('checkbox', { name: 'Finance approval' }));

    await waitFor(() => {
      expect(urlOf(fetchMock.mock.lastCall?.[0])).toContain('status=MANAGER_APPROVED');
    });
    expect(screen.getByRole('button', { name: 'Filter Department' })).toBeInTheDocument();
  });

  it('says when nothing is waiting', async () => {
    mockFetch(() => jsonResponse(pageOf([])));
    renderInbox('APPROVER_FINANCE');

    expect(await screen.findByText('Nothing waiting for you')).toBeInTheDocument();
  });

  it('tells other roles who approves', () => {
    renderInbox('REQUESTER');

    expect(screen.getByText("You can't approve requisitions")).toBeInTheDocument();
  });
});
