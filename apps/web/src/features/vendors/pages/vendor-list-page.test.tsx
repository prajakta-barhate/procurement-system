import type { Role } from '@procurement/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse, mockFetch, pageOf, urlOf } from '@/test/fetch-mock';
import { renderPage } from '@/test/render';
import { testVendor } from '../test-data';
import { VendorListPage } from './vendor-list-page';

function renderList(role: Role, route = '/vendors') {
  return renderPage(<VendorListPage />, { role, path: '/vendors', route });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('VendorListPage', () => {
  it('lists vendors with their details', async () => {
    mockFetch(() => jsonResponse(pageOf([testVendor()])));
    renderList('REQUESTER');

    const row = (await screen.findByText('Sahyadri Office Supplies Pvt Ltd')).closest('tr');
    expect(row).not.toBeNull();
    expect(within(row as HTMLElement).getByText('27AAPFU0939F1ZV')).toBeInTheDocument();
    expect(within(row as HTMLElement).getByText('Active')).toBeInTheDocument();
  });

  it('links each vendor name to its details page', async () => {
    const vendor = testVendor();
    mockFetch(() => jsonResponse(pageOf([vendor])));
    renderList('REQUESTER');

    expect(await screen.findByRole('link', { name: vendor.name })).toHaveAttribute(
      'href',
      `/vendors/${vendor.id}`,
    );
  });

  it('tells view-only users how to make changes', async () => {
    mockFetch(() => jsonResponse(pageOf([testVendor()])));
    renderList('APPROVER_MANAGER');

    expect(await screen.findByText(/View only/)).toBeInTheDocument();
  });

  it('does not show the view-only hint to a purchase officer', async () => {
    mockFetch(() => jsonResponse(pageOf([testVendor()])));
    renderList('PURCHASE_OFFICER');
    await screen.findByText('Sahyadri Office Supplies Pvt Ltd');

    expect(screen.queryByText(/View only/)).not.toBeInTheDocument();
  });

  it.each([
    ['REQUESTER', false, false],
    ['PURCHASE_OFFICER', true, false],
    ['ADMIN', true, true],
  ] as const)('as %s shows add/edit: %s, delete: %s', async (role, canEdit, canDelete) => {
    mockFetch(() => jsonResponse(pageOf([testVendor()])));
    renderList(role);
    await screen.findByText('Sahyadri Office Supplies Pvt Ltd');

    expect(screen.queryByRole('link', { name: 'Add vendor' }) !== null).toBe(canEdit);
    expect(screen.queryByRole('link', { name: /^Edit / }) !== null).toBe(canEdit);
    expect(screen.queryByRole('button', { name: /^Delete / }) !== null).toBe(canDelete);
  });

  it('shows an empty state', async () => {
    mockFetch(() => jsonResponse(pageOf([])));
    renderList('ADMIN');

    expect(await screen.findByText('No vendors yet')).toBeInTheDocument();
  });

  it('shows an error with retry', async () => {
    const fetchMock = mockFetch(() =>
      jsonResponse({ error: { code: 'INTERNAL_ERROR', message: 'Database unavailable' } }, 500),
    );
    renderList('ADMIN');

    expect(await screen.findByText('Database unavailable')).toBeInTheDocument();
    fetchMock.mockImplementation(() => Promise.resolve(jsonResponse(pageOf([testVendor()]))));
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByText('Sahyadri Office Supplies Pvt Ltd')).toBeInTheDocument();
  });

  it('filters by payment terms and status from the column headers', async () => {
    const fetchMock = mockFetch(() => jsonResponse(pageOf([testVendor()])));
    renderPage(<VendorListPage />, { role: 'REQUESTER', path: '/vendors', route: '/vendors' });
    await screen.findByRole('link', { name: testVendor().name });
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Filter Payment terms' }));
    await user.click(screen.getByRole('checkbox', { name: 'Advance' }));
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Filter Status' }));
    await user.click(screen.getByRole('checkbox', { name: 'Inactive' }));

    await waitFor(() => {
      const url = urlOf(fetchMock.mock.lastCall?.[0]);
      expect(url).toContain('paymentTerms=ADVANCE');
      expect(url).toContain('status=INACTIVE');
    });
  });

  it('asks the server for the clicked sort order', async () => {
    const fetchMock = mockFetch(() => jsonResponse(pageOf([testVendor()])));
    renderList('ADMIN');
    await screen.findByText('Sahyadri Office Supplies Pvt Ltd');

    await userEvent.click(screen.getByRole('button', { name: 'Code' }));

    await waitFor(() => {
      expect(urlOf(fetchMock.mock.lastCall?.[0])).toContain('sortBy=code&sortOrder=asc');
    });
    expect(screen.getByRole('columnheader', { name: 'Code' })).toHaveAttribute(
      'aria-sort',
      'ascending',
    );
  });

  it('deletes a vendor after confirmation', async () => {
    const vendor = testVendor();
    const fetchMock = mockFetch((_url, init) =>
      init?.method === 'DELETE'
        ? new Response(null, { status: 204 })
        : jsonResponse(pageOf([vendor])),
    );
    renderList('ADMIN');

    await userEvent.click(await screen.findByRole('button', { name: `Delete ${vendor.name}` }));
    const dialog = await screen.findByRole('alertdialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete vendor' }));

    await waitFor(() => {
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    });
    const deleteCall = fetchMock.mock.calls.find(([, init]) => init?.method === 'DELETE');
    expect(urlOf(deleteCall?.[0])).toBe(`/api/vendors/${vendor.id}`);
  });
});
