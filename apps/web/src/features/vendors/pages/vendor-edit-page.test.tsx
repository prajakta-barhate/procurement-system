import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse, mockFetch } from '@/test/fetch-mock';
import { renderPage } from '@/test/render';
import { testVendor } from '../test-data';
import { VendorEditPage } from './vendor-edit-page';

const vendor = testVendor();

function renderEdit(role: 'ADMIN' | 'REQUESTER') {
  return renderPage(<VendorEditPage />, {
    role,
    path: '/vendors/:id/edit',
    route: `/vendors/${vendor.id}/edit`,
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('VendorEditPage', () => {
  it('saves and leaves without asking about unsaved changes', async () => {
    const fetchMock = mockFetch((_url, init) =>
      init?.method === 'PATCH'
        ? jsonResponse({ ...vendor, name: 'Renamed Supplies' })
        : jsonResponse(vendor),
    );
    renderEdit('ADMIN');

    const name = await screen.findByLabelText('Vendor name');
    await userEvent.clear(name);
    await userEvent.type(name, 'Renamed Supplies');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByText('Navigated away')).toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'PATCH')).toBe(true);
  });

  it('tells a view-only user who can edit vendors', async () => {
    mockFetch(() => jsonResponse(vendor));
    renderEdit('REQUESTER');

    expect(await screen.findByText("You can't edit vendors")).toBeInTheDocument();
    expect(screen.getByText(/Only Admin or Purchase officer can do this/)).toBeInTheDocument();
  });
});
