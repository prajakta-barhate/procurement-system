import type { Role } from '@procurement/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse, mockFetch, pageOf, urlOf } from '@/test/fetch-mock';
import { renderPage } from '@/test/render';
import { testItem } from '../test-data';
import { ItemListPage } from './item-list-page';

function renderList(role: Role, route = '/items') {
  return renderPage(<ItemListPage />, { role, path: '/items', route });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ItemListPage', () => {
  it('lists items with category, unit and price in rupees', async () => {
    const item = testItem();
    mockFetch(() => jsonResponse(pageOf([item])));
    renderList('REQUESTER');

    const row = (await screen.findByRole('link', { name: item.name })).closest('tr');
    expect(row).not.toBeNull();
    const cells = within(row as HTMLElement);
    expect(cells.getByText('Packaging')).toBeInTheDocument();
    expect(cells.getByText('Reams')).toBeInTheDocument();
    expect(cells.getByText('₹285.00')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: item.name })).toHaveAttribute(
      'href',
      `/items/${item.id}`,
    );
  });

  it('filters by several categories from the column header', async () => {
    const fetchMock = mockFetch(() => jsonResponse(pageOf([testItem()])));
    renderList('REQUESTER');
    await screen.findByText('A4 copier paper, 75 gsm');
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Filter Category' }));
    await user.click(screen.getByRole('checkbox', { name: 'Raw materials' }));
    await user.click(screen.getByRole('checkbox', { name: 'Marketing materials' }));

    await waitFor(() => {
      expect(urlOf(fetchMock.mock.lastCall?.[0])).toContain(
        'category=RAW_MATERIALS%2CMARKETING_MATERIALS',
      );
    });
    expect(screen.getByRole('button', { name: 'Filter Category, 2 selected' })).toBeInTheDocument();
  });

  it('clears every column filter at once', async () => {
    const fetchMock = mockFetch(() => jsonResponse(pageOf([testItem()])));
    renderList('REQUESTER', '/items?category=RAW_MATERIALS&status=INACTIVE');
    await screen.findByText('A4 copier paper, 75 gsm');

    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }));

    await waitFor(() => {
      expect(urlOf(fetchMock.mock.lastCall?.[0])).not.toMatch(/category|status/);
    });
    expect(screen.queryByRole('button', { name: 'Clear filters' })).not.toBeInTheDocument();
  });

  it('suggests clearing filters when nothing matches', async () => {
    mockFetch(() => jsonResponse(pageOf([])));
    renderList('REQUESTER', '/items?category=MARKETING_MATERIALS');

    expect(await screen.findByText('No items match')).toBeInTheDocument();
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
    ['REQUESTER', false, false],
    ['PURCHASE_OFFICER', true, false],
    ['ADMIN', true, true],
  ] as const)('as %s shows add/edit: %s, delete: %s', async (role, canEdit, canDelete) => {
    const item = testItem();
    mockFetch(() => jsonResponse(pageOf([item])));
    renderList(role);
    await screen.findByRole('link', { name: item.name });

    expect(screen.queryByRole('link', { name: 'Add item' }) !== null).toBe(canEdit);
    expect(screen.queryByRole('link', { name: `Edit ${item.name}` }) !== null).toBe(canEdit);
    expect(screen.queryByRole('button', { name: `Delete ${item.name}` }) !== null).toBe(canDelete);
    expect(screen.queryByText(/View only/) !== null).toBe(!canEdit);
  });
});
