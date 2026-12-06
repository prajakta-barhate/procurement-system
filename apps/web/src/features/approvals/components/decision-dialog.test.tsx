import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse, mockFetch, urlOf } from '@/test/fetch-mock';
import { renderPage } from '@/test/render';
import { testRequisition } from '@/features/requisitions/test-data';
import { type Decision, DecisionDialog } from './decision-dialog';

const pr = testRequisition({ status: 'SUBMITTED', allowedActions: ['APPROVE', 'REJECT'] });

function renderDialog(decision: Decision, overrides: Partial<typeof pr> = {}) {
  const onDecided = vi.fn();
  renderPage(
    <DecisionDialog
      requisition={{ ...pr, ...overrides }}
      decision={decision}
      onClose={() => undefined}
      onDecided={onDecided}
    />,
    { role: 'APPROVER_MANAGER', path: '/approvals', route: '/approvals' },
  );
  return onDecided;
}

const bodyOf = (init: RequestInit | undefined): unknown =>
  JSON.parse(typeof init?.body === 'string' ? init.body : 'null');

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('DecisionDialog', () => {
  it('will not reject without a reason, and says so on the field', async () => {
    const fetchMock = mockFetch(() => jsonResponse(pr));
    renderDialog('REJECT');
    const dialog = await screen.findByRole('alertdialog');

    await userEvent.type(within(dialog).getByLabelText('Reason for rejecting'), ' no ');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Reject' }));

    expect(
      within(dialog).getByText('Tell the requester why, in at least 5 characters'),
    ).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Reason for rejecting')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects with the reason and reports the result', async () => {
    const rejected = { ...pr, status: 'REJECTED' as const };
    const fetchMock = mockFetch(() => jsonResponse(rejected));
    const onDecided = renderDialog('REJECT');
    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveTextContent(`It goes back to ${pr.requester.name}`);

    await userEvent.type(
      within(dialog).getByLabelText('Reason for rejecting'),
      'Split it into two orders',
    );
    await userEvent.click(within(dialog).getByRole('button', { name: 'Reject' }));

    await vi.waitFor(() => {
      expect(onDecided).toHaveBeenCalledWith(rejected, 'REJECT');
    });
    expect(urlOf(fetchMock.mock.calls[0]?.[0])).toBe(`/api/requisitions/${pr.id}/reject`);
    expect(bodyOf(fetchMock.mock.calls[0]?.[1])).toEqual({ comment: 'Split it into two orders' });
  });

  it('approves without a comment and explains the finance step when needed', async () => {
    const fetchMock = mockFetch(() => jsonResponse(pr));
    renderDialog('APPROVE', { needsFinanceApproval: true });
    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveTextContent('goes to finance for the second approval');

    await userEvent.click(within(dialog).getByRole('button', { name: 'Approve' }));

    await vi.waitFor(() => {
      expect(urlOf(fetchMock.mock.calls[0]?.[0])).toBe(`/api/requisitions/${pr.id}/approve`);
    });
    expect(bodyOf(fetchMock.mock.calls[0]?.[1])).toEqual({});
  });

  it('shows why the server refused', async () => {
    mockFetch(() =>
      jsonResponse(
        { error: { code: 'FORBIDDEN', message: 'You cannot approve your own requisition' } },
        403,
      ),
    );
    renderDialog('APPROVE');
    const dialog = await screen.findByRole('alertdialog');

    await userEvent.click(within(dialog).getByRole('button', { name: 'Approve' }));

    expect(
      await within(dialog).findByText('You cannot approve your own requisition'),
    ).toBeInTheDocument();
  });
});
