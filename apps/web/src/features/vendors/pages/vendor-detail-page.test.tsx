import type { Role } from '@procurement/shared';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse, mockFetch, urlOf } from '@/test/fetch-mock';
import { renderPage } from '@/test/render';
import { testVendor } from '../test-data';
import { VendorDetailPage } from './vendor-detail-page';

const vendor = testVendor();

function renderDetail(role: Role) {
  return renderPage(<VendorDetailPage />, {
    role,
    path: '/vendors/:id',
    route: `/vendors/${vendor.id}`,
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('VendorDetailPage', () => {
  it('shows every vendor detail to a view-only user, without edit or delete', async () => {
    mockFetch(() => jsonResponse(vendor));
    renderDetail('REQUESTER');

    expect(await screen.findByRole('heading', { name: vendor.name })).toBeInTheDocument();
    for (const text of [
      vendor.code,
      vendor.contactPerson,
      vendor.gstin,
      vendor.address,
      'Net 30 days',
    ]) {
      expect(screen.getByText(text)).toBeInTheDocument();
    }
    expect(screen.getByRole('link', { name: vendor.email })).toHaveAttribute(
      'href',
      `mailto:${vendor.email}`,
    );
    expect(screen.getByRole('link', { name: vendor.phone })).toHaveAttribute(
      'href',
      'tel:+919876543001',
    );
    expect(screen.queryByRole('link', { name: 'Edit' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
  });

  it('lets a purchase officer edit but not delete', async () => {
    mockFetch(() => jsonResponse(vendor));
    renderDetail('PURCHASE_OFFICER');

    expect(await screen.findByRole('link', { name: 'Edit' })).toHaveAttribute(
      'href',
      `/vendors/${vendor.id}/edit`,
    );
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
  });

  it('lets an admin delete, then returns to the list', async () => {
    const fetchMock = mockFetch((_url, init) =>
      init?.method === 'DELETE' ? new Response(null, { status: 204 }) : jsonResponse(vendor),
    );
    renderDetail('ADMIN');

    await userEvent.click(await screen.findByRole('button', { name: 'Delete' }));
    await userEvent.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete vendor' }),
    );

    expect(await screen.findByText('Navigated away')).toBeInTheDocument();
    const deleteCall = fetchMock.mock.calls.find(([, init]) => init?.method === 'DELETE');
    expect(urlOf(deleteCall?.[0])).toBe(`/api/vendors/${vendor.id}`);
  });

  it('explains when the vendor does not exist', async () => {
    mockFetch(() =>
      jsonResponse(
        { error: { code: 'NOT_FOUND', message: `No vendor with id ${vendor.id}` } },
        404,
      ),
    );
    renderDetail('REQUESTER');

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load this vendor');
  });
});
