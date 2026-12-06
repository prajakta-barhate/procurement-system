import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse, mockFetch } from '@/test/fetch-mock';
import { renderPage } from '@/test/render';
import { testItem } from '../test-data';
import { ItemCreatePage } from './item-create-page';

function renderCreate(role: 'PURCHASE_OFFICER' | 'REQUESTER') {
  return renderPage(<ItemCreatePage />, { role, path: '/items/new', route: '/items/new' });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ItemCreatePage', () => {
  it('adds an item and opens it without asking about unsaved changes', async () => {
    const item = testItem();
    const fetchMock = mockFetch(() => jsonResponse(item, 201));
    renderCreate('PURCHASE_OFFICER');
    const user = userEvent.setup();

    await user.type(screen.getByLabelText('Item code'), item.code);
    await user.type(screen.getByLabelText('Item name'), item.name);
    await user.type(screen.getByLabelText('Estimated unit price (₹)'), item.estimatedUnitPrice);
    await user.click(screen.getByRole('button', { name: 'Add item' }));

    expect(await screen.findByText('Navigated away')).toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(fetchMock.mock.calls[0]?.[1]?.method).toBe('POST');
  });

  it('tells a view-only user who can add items', () => {
    renderCreate('REQUESTER');

    expect(screen.getByText("You can't add items")).toBeInTheDocument();
    expect(screen.getByText(/Only Admin or Purchase officer can do this/)).toBeInTheDocument();
  });
});
