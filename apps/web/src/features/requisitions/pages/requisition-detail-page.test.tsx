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

  it('lets an approver approve or reject, and shows the approval route', async () => {
    const pr = testRequisition({
      status: 'SUBMITTED',
      needsFinanceApproval: true,
      allowedActions: ['APPROVE', 'REJECT'],
    });
    mockFetch(() => jsonResponse(pr));
    renderDetail(pr);

    expect(await screen.findByRole('button', { name: 'Approve' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reject' })).toBeInTheDocument();
    expect(screen.getByText('Manager, then finance (above the finance limit)')).toBeInTheDocument();
    expect(screen.getByText('Waiting for manager approval by Kavita Rao')).toBeInTheDocument();
    expect(
      screen.getByText('Waiting for your decision (manager approval): approve or reject it above.'),
    ).toHaveRole('status');
  });

  it('tells someone who may not decide who will, and how to try it', async () => {
    const pr = testRequisition({ status: 'MANAGER_APPROVED', allowedActions: [] });
    mockFetch(() =>
      jsonResponse({
        ...pr,
        nextApprovers: {
          step: 'FINANCE',
          users: [
            { id: '0a5e4f0e-0002-4000-8000-000000000005', name: 'Neha Gupta' },
            { id: '0a5e4f0e-0002-4000-8000-000000000010', name: 'Farhan Qureshi' },
          ],
        },
      }),
    );
    renderDetail(pr);

    expect(
      await screen.findByText('Waiting for finance approval by Neha Gupta or Farhan Qureshi.'),
    ).toHaveRole('status');
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
  });

  it('shows the history, and why it was rejected, and offers a resubmit', async () => {
    const actor = (name: string, role: 'REQUESTER' | 'APPROVER_MANAGER') => ({
      id: '0a5e4f0e-0002-4000-8000-000000000003',
      name,
      role,
    });
    const pr = testRequisition({
      status: 'REJECTED',
      allowedActions: ['EDIT', 'SUBMIT'],
      history: [
        {
          id: '0a5e4f0e-0007-4000-8000-000000000001',
          number: null,
          action: 'SUBMIT',
          fromStatus: 'DRAFT',
          toStatus: 'SUBMITTED',
          actor: actor('Priya', 'REQUESTER'),
          comment: null,
          createdAt: '2026-12-05T05:00:00.000Z',
        },
        {
          id: '0a5e4f0e-0007-4000-8000-000000000002',
          number: 'APR-2026-0004',
          action: 'REJECT',
          fromStatus: 'SUBMITTED',
          toStatus: 'REJECTED',
          actor: actor('Kavita Rao', 'APPROVER_MANAGER'),
          comment: 'Too many chairs',
          createdAt: '2026-12-05T10:15:00.000Z',
        },
      ],
    });
    mockFetch(() => jsonResponse(pr));
    renderDetail(pr);

    const history = await screen.findByRole('list', { name: `History of ${pr.number}` });
    expect(within(history).getByText('Created as a draft')).toBeInTheDocument();
    expect(within(history).getByText('Submitted for approval')).toBeInTheDocument();
    expect(
      within(history).getByText('APR-2026-0004 · Kavita Rao (Manager) · 5 Dec 2026, 3:45 pm'),
    ).toBeInTheDocument();
    expect(within(history).getByText('“Too many chairs”')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Rejected by Kavita Rao: “Too many chairs”. Edit it and resubmit it for approval.',
    );
    expect(screen.getByRole('button', { name: 'Resubmit for approval' })).toBeInTheDocument();
  });

  it('tells anyone else who must fix a rejected requisition', async () => {
    const pr = testRequisition({
      status: 'REJECTED',
      allowedActions: [],
      history: [
        {
          id: '0a5e4f0e-0007-4000-8000-000000000003',
          number: 'APR-2026-0005',
          action: 'REJECT',
          fromStatus: 'SUBMITTED',
          toStatus: 'REJECTED',
          actor: {
            id: '0a5e4f0e-0002-4000-8000-000000000003',
            name: 'Kavita Rao',
            role: 'APPROVER_MANAGER',
          },
          comment: 'Too many chairs',
          createdAt: '2026-12-05T10:15:00.000Z',
        },
      ],
    });
    mockFetch(() => jsonResponse(pr));
    renderDetail(pr);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      `Rejected by Kavita Rao: “Too many chairs”. Only ${pr.requester.name}, who raised it, can edit and resubmit it.`,
    );
    const history = screen.getByRole('list', { name: `History of ${pr.number}` });
    expect(
      within(history).getByText(`Waiting for ${pr.requester.name} to edit and resubmit`),
    ).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Edit' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Resubmit for approval' })).not.toBeInTheDocument();
  });

  it('explains when the requisition does not exist', async () => {
    mockFetch(() => jsonResponse({ error: { code: 'NOT_FOUND', message: 'No requisition' } }, 404));
    renderDetail(testRequisition());

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load this requisition');
  });

  it('offers the purchase officer an order for an approved requisition', async () => {
    const pr = testRequisition({ status: 'APPROVED', allowedActions: ['CREATE_PO'] });
    mockFetch(() => jsonResponse(pr));
    renderDetail(pr);

    expect(await screen.findByRole('link', { name: 'Create purchase order' })).toHaveAttribute(
      'href',
      `/purchase-orders/new?requisitionId=${pr.id}`,
    );
  });

  it('links to its purchase order and waits for delivery', async () => {
    const pr = testRequisition({
      status: 'PO_CREATED',
      allowedActions: [],
      purchaseOrders: [
        {
          id: '0a5e4f0e-0008-4000-8000-000000000001',
          number: 'PO-2026-0001',
          status: 'PARTIALLY_RECEIVED',
        },
      ],
    });
    mockFetch(() => jsonResponse(pr));
    renderDetail(pr);

    expect(await screen.findByRole('link', { name: 'PO-2026-0001' })).toHaveAttribute(
      'href',
      '/purchase-orders/0a5e4f0e-0008-4000-8000-000000000001',
    );
    expect(screen.getByText('Partly received')).toBeInTheDocument();
    expect(screen.getByText('Waiting for delivery on PO-2026-0001')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Create purchase order' })).not.toBeInTheDocument();
  });

  it('lists a cancelled order beside the one that replaced it', async () => {
    const pr = testRequisition({
      status: 'PO_CREATED',
      allowedActions: [],
      purchaseOrders: [
        { id: '0a5e4f0e-0008-4000-8000-000000000001', number: 'PO-2026-0001', status: 'CANCELLED' },
        { id: '0a5e4f0e-0008-4000-8000-000000000002', number: 'PO-2026-0002', status: 'ISSUED' },
      ],
    });
    mockFetch(() => jsonResponse(pr));
    renderDetail(pr);

    expect(await screen.findByText('Purchase orders')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'PO-2026-0001' })).toBeInTheDocument();
    expect(screen.getByText('Waiting for delivery on PO-2026-0002')).toBeInTheDocument();
  });
});
