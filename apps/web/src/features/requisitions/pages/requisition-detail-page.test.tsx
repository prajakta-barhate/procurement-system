import type { RequisitionDetail } from '@procurement/shared';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse, mockFetch, urlOf } from '@/test/fetch-mock';
import { renderPage } from '@/test/render';
import { testRequisition } from '../test-data';
import { RequisitionDetailPage } from './requisition-detail-page';

function renderDetail(requisition: RequisitionDetail) {
  return renderPage(<RequisitionDetailPage />, {
    role: 'REQUESTER',
    path: '/requisitions/:id',
    route: `/requisitions/${requisition.id}`,
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('RequisitionDetailPage', () => {
  it('shows the details, lines and server total, with the owner’s actions', async () => {
    const pr = testRequisition();
    mockFetch(() => jsonResponse(pr));
    renderDetail(pr);

    expect(await screen.findByRole('heading', { name: pr.number })).toBeInTheDocument();
    for (const text of [
      'Draft',
      '20 Dec 2026',
      pr.justification,
      '3 Reams',
      '2.5 Kilograms (kg)',
    ]) {
      expect(screen.getByText(text)).toBeInTheDocument();
    }
    const table = screen.getByRole('table', { name: `Items on ${pr.number}` });
    expect(within(table).getByText('₹970.25')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Edit' })).toHaveAttribute(
      'href',
      `/requisitions/${pr.id}/edit`,
    );
    expect(screen.getByRole('button', { name: 'Submit for approval' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancel requisition' })).toBeInTheDocument();
  });

  it('submits after confirming and shows the new status', async () => {
    const pr = testRequisition();
    const submitted = { ...pr, status: 'SUBMITTED' as const, allowedActions: [] };
    const fetchMock = mockFetch((_url, init) =>
      init?.method === 'POST' ? jsonResponse(submitted) : jsonResponse(pr),
    );
    renderDetail(pr);

    await userEvent.click(await screen.findByRole('button', { name: 'Submit for approval' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveTextContent(`Submit ${pr.number}?`);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Submit' }));

    expect(await screen.findByText(`${pr.number} submitted for approval`)).toBeInTheDocument();
    expect(screen.getByText('Submitted')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Submit for approval' })).not.toBeInTheDocument();
    const post = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST');
    expect(urlOf(post?.[0])).toBe(`/api/requisitions/${pr.id}/submit`);
  });

  it('shows why an action failed inside the dialog', async () => {
    const pr = testRequisition();
    mockFetch((_url, init) =>
      init?.method === 'POST'
        ? jsonResponse({ error: { code: 'CONFLICT', message: 'Item ITM-006 is inactive' } }, 409)
        : jsonResponse(pr),
    );
    renderDetail(pr);

    await userEvent.click(await screen.findByRole('button', { name: 'Cancel requisition' }));
    const dialog = await screen.findByRole('alertdialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel requisition' }));

    expect(await within(dialog).findByText('Item ITM-006 is inactive')).toBeInTheDocument();
  });

  it('offers no actions to someone else', async () => {
    const pr = testRequisition({ status: 'SUBMITTED', allowedActions: [] });
    mockFetch(() => jsonResponse(pr));
    renderDetail(pr);

    await screen.findByRole('heading', { name: pr.number });
    expect(screen.queryByRole('link', { name: 'Edit' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Submit|Cancel/ })).not.toBeInTheDocument();
  });

  it('does not offer to submit a draft without items', async () => {
    const pr = testRequisition({ lines: [], lineCount: 0, totalAmount: '0.00' });
    mockFetch(() => jsonResponse(pr));
    renderDetail(pr);

    expect(
      await screen.findByText('Edit the draft to add the items you need before submitting it.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Submit for approval' })).not.toBeInTheDocument();
  });

  it('explains when the requisition does not exist', async () => {
    mockFetch(() => jsonResponse({ error: { code: 'NOT_FOUND', message: 'No requisition' } }, 404));
    renderDetail(testRequisition());

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load this requisition');
  });
});
