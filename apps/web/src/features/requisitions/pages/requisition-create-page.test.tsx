import { todayIsoDate } from '@procurement/shared';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse, mockFetch, pageOf } from '@/test/fetch-mock';
import { renderPage } from '@/test/render';
import { paper, testRequisition, vendor } from '../test-data';
import { RequisitionCreatePage } from './requisition-create-page';

function renderCreate(role: 'REQUESTER' | 'PURCHASE_OFFICER') {
  return renderPage(<RequisitionCreatePage />, {
    role,
    path: '/requisitions/new',
    route: '/requisitions/new',
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('RequisitionCreatePage', () => {
  it('saves a draft and opens it without asking about unsaved changes', async () => {
    const fetchMock = mockFetch((url, init) => {
      if (init?.method === 'POST') return jsonResponse(testRequisition(), 201);
      return url.startsWith('/api/vendors')
        ? jsonResponse(pageOf([vendor]))
        : jsonResponse(pageOf([paper]));
    });
    renderCreate('REQUESTER');
    const user = userEvent.setup();

    await user.type(await screen.findByLabelText('Required by'), todayIsoDate());
    await user.type(screen.getByLabelText('Justification'), 'Paper for the monthly reports');
    await user.selectOptions(screen.getByLabelText('Item, line 1'), paper.id);
    await user.type(screen.getByLabelText('Quantity, line 1'), '2');
    await user.click(screen.getByRole('button', { name: 'Save draft' }));

    expect(await screen.findByText('Navigated away')).toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    const post = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST');
    expect(post?.[1]?.body).toContain(`"itemId":"${paper.id}"`);
  });

  it('tells other roles who can raise requisitions', () => {
    renderCreate('PURCHASE_OFFICER');

    expect(screen.getByText("You can't raise requisitions")).toBeInTheDocument();
    expect(screen.getByText(/Only Requester or Admin can do this/)).toBeInTheDocument();
  });
});
