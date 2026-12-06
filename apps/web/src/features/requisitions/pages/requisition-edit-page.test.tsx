import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse, mockFetch, pageOf, urlOf } from '@/test/fetch-mock';
import { renderPage } from '@/test/render';
import { paper, sugar, testRequisition, vendor } from '../test-data';
import { RequisitionEditPage } from './requisition-edit-page';

function renderEdit(id: string) {
  return renderPage(<RequisitionEditPage />, {
    role: 'REQUESTER',
    path: '/requisitions/:id/edit',
    route: `/requisitions/${id}/edit`,
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('RequisitionEditPage', () => {
  it('saves changed lines with PATCH and opens the requisition', async () => {
    const pr = testRequisition();
    const fetchMock = mockFetch((url, init) => {
      if (init?.method === 'PATCH') return jsonResponse(pr);
      if (url.startsWith('/api/items')) return jsonResponse(pageOf([paper, sugar]));
      if (url.startsWith('/api/vendors')) return jsonResponse(pageOf([vendor]));
      return jsonResponse(pr);
    });
    renderEdit(pr.id);
    const user = userEvent.setup();

    const quantity = await screen.findByLabelText('Quantity, line 1');
    expect(quantity).toHaveValue('3');
    await user.clear(quantity);
    await user.type(quantity, '5');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByText('Navigated away')).toBeInTheDocument();
    const patch = fetchMock.mock.calls.find(([, init]) => init?.method === 'PATCH');
    expect(urlOf(patch?.[0])).toBe(`/api/requisitions/${pr.id}`);
    expect(patch?.[1]?.body).toContain('"quantity":"5"');
  });

  it('explains that a submitted requisition can no longer be changed', async () => {
    const pr = testRequisition({ status: 'SUBMITTED', allowedActions: [] });
    mockFetch(() => jsonResponse(pr));
    renderEdit(pr.id);

    expect(await screen.findByText(/PR-2026-0001 is submitted/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save changes' })).not.toBeInTheDocument();
  });
});
