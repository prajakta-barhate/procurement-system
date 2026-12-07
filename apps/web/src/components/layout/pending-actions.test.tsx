import type { Role } from '@procurement/shared';
import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TOAST_DURATION_MS } from '@/components/ui/toast';
import { testRequisitionSummary } from '@/features/requisitions/test-data';
import { jsonResponse, mockFetch } from '@/test/fetch-mock';
import { renderRoutes, testUser } from '@/test/render';
import { PendingActions } from './pending-actions';

const WAITING = {
  ...testRequisitionSummary({ status: 'SUBMITTED', statusChangedAt: '2026-12-01T04:15:00.000Z' }),
  ageDays: 6,
};

function pageWithTotal(total: number) {
  return {
    data: total > 0 ? [WAITING] : [],
    meta: { page: 1, pageSize: 5, total, totalPages: total > 0 ? 1 : 0 },
  };
}

function renderBell(role: Role, total: number) {
  const fetchMock = mockFetch(() => jsonResponse(pageWithTotal(total)));
  renderRoutes(
    [
      { path: '/', element: <PendingActions /> },
      { path: '*', element: <p>Navigated away</p> },
    ],
    { role, route: '/' },
  );
  return fetchMock;
}

const bell = () => screen.findByRole('button', { name: /^Pending actions:/ });

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('PendingActions', () => {
  it('counts the approvals waiting and says so on hover', async () => {
    const fetchMock = renderBell('APPROVER_MANAGER', 3);

    const button = await screen.findByRole('button', {
      name: 'Pending actions: 3 requisitions waiting for your approval',
    });
    expect(within(button).getByText('3')).toBeInTheDocument();
    expect(fetchMock.mock.calls[0]?.[0]).toContain('/api/approvals/inbox?');

    await userEvent.hover(await bell());
    expect(await screen.findByRole('tooltip')).toHaveTextContent(
      '3 requisitions waiting for your approval',
    );
  });

  it('lists the oldest with when each started waiting, and links to Approvals', async () => {
    renderBell('APPROVER_FINANCE', 3);
    await userEvent.click(await bell());

    const panel = await screen.findByRole('dialog', { name: 'Pending actions' });
    expect(within(panel).getByText('Waiting for your approval (3)')).toBeInTheDocument();
    expect(within(panel).getByRole('link', { name: WAITING.number })).toHaveAttribute(
      'href',
      `/requisitions/${WAITING.id}`,
    );
    expect(within(panel).getByText(/^Waiting since 1 Dec 2026, 9:45 am · \d+ days$/)).toBeVisible();

    await userEvent.click(within(panel).getByRole('link', { name: 'Open approvals' }));
    expect(await screen.findByText('Navigated away')).toBeInTheDocument();
  });

  it('reminds the user once with a toast that closes', async () => {
    renderBell('APPROVER_MANAGER', 2);

    const toast = await screen.findByText(
      'You have 2 requisitions waiting for your approval. Please review them.',
    );
    expect(screen.getByRole('link', { name: 'Review now' })).toHaveAttribute('href', '/approvals');

    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(toast).not.toBeInTheDocument();
    // The bell keeps the count: it is work outstanding, not an unread message.
    expect(within(await bell()).getByText('2')).toBeInTheDocument();
  });

  it('closes the toast by itself after a while', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    renderBell('APPROVER_MANAGER', 1);

    expect(await screen.findByText(/Please review them/)).toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(TOAST_DURATION_MS);
    });
    expect(screen.queryByText(/Please review them/)).not.toBeInTheDocument();
  });

  it('shows no badge and no toast when nothing waits', async () => {
    renderBell('APPROVER_MANAGER', 0);

    const button = await screen.findByRole('button', {
      name: 'Pending actions: 0 requisitions waiting for your approval',
    });
    expect(within(button).queryByText('0')).not.toBeInTheDocument();
    expect(screen.queryByText(/Please review them/)).not.toBeInTheDocument();
  });

  it('points the purchase officer at approved requisitions to order', async () => {
    const fetchMock = renderBell('PURCHASE_OFFICER', 1);

    expect(
      await screen.findByRole('button', {
        name: 'Pending actions: 1 approved requisition waiting for a purchase order',
      }),
    ).toBeInTheDocument();
    expect(fetchMock.mock.calls[0]?.[0]).toContain('status=APPROVED');
    expect(screen.getByRole('link', { name: 'Review now' })).toHaveAttribute(
      'href',
      '/purchase-orders/new',
    );
  });

  it('points a requester at their own rejected requisitions', async () => {
    const fetchMock = renderBell('REQUESTER', 1);
    const { id } = testUser('REQUESTER');

    expect(
      await screen.findByRole('button', {
        name: 'Pending actions: 1 rejected requisition waiting for your changes',
      }),
    ).toBeInTheDocument();
    expect(fetchMock.mock.calls[0]?.[0]).toContain(`requesterId=${id}`);
    expect(screen.getByRole('link', { name: 'Review now' })).toHaveAttribute(
      'href',
      `/requisitions?status=REJECTED&requesterId=${id}`,
    );
  });

  it('says when the count cannot be checked', async () => {
    mockFetch(() => jsonResponse({ error: { code: 'INTERNAL', message: 'Down' } }, 500));
    renderRoutes([{ path: '/', element: <PendingActions /> }], {
      role: 'APPROVER_MANAGER',
      route: '/',
    });

    expect(
      await screen.findByRole('button', {
        name: 'Pending actions: Could not check pending actions',
      }),
    ).toBeInTheDocument();
  });
});
