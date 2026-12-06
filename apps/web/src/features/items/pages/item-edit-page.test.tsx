import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse, mockFetch } from '@/test/fetch-mock';
import { renderPage } from '@/test/render';
import { testItem } from '../test-data';
import { ItemEditPage } from './item-edit-page';

const item = testItem();

function renderEdit(role: 'ADMIN' | 'APPROVER_FINANCE') {
  return renderPage(<ItemEditPage />, {
    role,
    path: '/items/:id/edit',
    route: `/items/${item.id}/edit`,
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ItemEditPage', () => {
  it('loads the item, saves only through PATCH and leaves without asking', async () => {
    const fetchMock = mockFetch((_url, init) =>
      init?.method === 'PATCH'
        ? jsonResponse({ ...item, estimatedUnitPrice: '299.00' })
        : jsonResponse(item),
    );
    renderEdit('ADMIN');

    const price = await screen.findByLabelText('Estimated unit price (₹)');
    expect(price).toHaveValue('285.00');
    await userEvent.clear(price);
    await userEvent.type(price, '299');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByText('Navigated away')).toBeInTheDocument();
    const patch = fetchMock.mock.calls.find(([, init]) => init?.method === 'PATCH');
    const body = patch?.[1]?.body;
    expect(typeof body === 'string' && JSON.parse(body)).toMatchObject({
      estimatedUnitPrice: '299',
    });
  });

  it('tells a view-only user who can edit items', () => {
    mockFetch(() => jsonResponse(item));
    renderEdit('APPROVER_FINANCE');

    expect(screen.getByText("You can't edit items")).toBeInTheDocument();
  });
});
