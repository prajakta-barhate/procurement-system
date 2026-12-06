import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse, mockFetch, urlOf } from '@/test/fetch-mock';
import { renderPage } from '@/test/render';
import { testItem } from '../test-data';
import { ItemDetailPage } from './item-detail-page';

const item = testItem({ unitOfMeasure: 'KG', estimatedUnitPrice: '125000.00' });

function renderDetail(role: 'REQUESTER' | 'ADMIN') {
  return renderPage(<ItemDetailPage />, {
    role,
    path: '/items/:id',
    route: `/items/${item.id}`,
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ItemDetailPage', () => {
  it('shows every detail and the quantity rule to a view-only user, without actions', async () => {
    mockFetch(() => jsonResponse(item));
    renderDetail('REQUESTER');

    expect(await screen.findByRole('heading', { name: item.name })).toBeInTheDocument();
    for (const text of [
      item.code,
      'Stationery',
      'Kilograms (kg)',
      '₹1,25,000.00',
      'Up to 3 decimal places, e.g. 2.5',
      item.description,
    ]) {
      expect(screen.getByText(text)).toBeInTheDocument();
    }
    expect(screen.queryByRole('link', { name: 'Edit' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
  });

  it('lets an admin delete, then returns to the list', async () => {
    const fetchMock = mockFetch((_url, init) =>
      init?.method === 'DELETE' ? new Response(null, { status: 204 }) : jsonResponse(item),
    );
    renderDetail('ADMIN');

    await userEvent.click(await screen.findByRole('button', { name: 'Delete' }));
    await userEvent.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete item' }),
    );

    expect(await screen.findByText('Navigated away')).toBeInTheDocument();
    const deleteCall = fetchMock.mock.calls.find(([, init]) => init?.method === 'DELETE');
    expect(urlOf(deleteCall?.[0])).toBe(`/api/items/${item.id}`);
  });

  it('explains when the item does not exist', async () => {
    mockFetch(() => jsonResponse({ error: { code: 'NOT_FOUND', message: 'No item' } }, 404));
    renderDetail('REQUESTER');

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load this item');
  });
});
