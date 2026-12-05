import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse, mockFetch } from '@/test/fetch-mock';
import { renderPage } from '@/test/render';
import { testVendor } from '../test-data';
import { VendorCreatePage } from './vendor-create-page';

function renderCreate(role: 'PURCHASE_OFFICER' | 'APPROVER_MANAGER') {
  return renderPage(<VendorCreatePage />, { role, path: '/vendors/new', route: '/vendors/new' });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('VendorCreatePage', () => {
  it('adds a vendor and returns to the list without asking about unsaved changes', async () => {
    const vendor = testVendor();
    const fetchMock = mockFetch(() => jsonResponse(vendor, 201));
    renderCreate('PURCHASE_OFFICER');
    const user = userEvent.setup();

    await user.type(screen.getByLabelText('Vendor code'), vendor.code);
    await user.type(screen.getByLabelText('GSTIN'), vendor.gstin);
    await user.type(screen.getByLabelText('Vendor name'), vendor.name);
    await user.type(screen.getByLabelText('Contact person'), vendor.contactPerson);
    await user.type(screen.getByLabelText('Email'), vendor.email);
    await user.type(screen.getByLabelText('Phone'), vendor.phone);
    await user.type(screen.getByLabelText('Address'), vendor.address);
    await user.click(screen.getByRole('button', { name: 'Add vendor' }));

    expect(await screen.findByText('Navigated away')).toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(fetchMock.mock.calls[0]?.[1]?.method).toBe('POST');
  });

  it('tells a view-only user who can add vendors', () => {
    renderCreate('APPROVER_MANAGER');

    expect(screen.getByText("You can't add vendors")).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add vendor' })).not.toBeInTheDocument();
  });
});
