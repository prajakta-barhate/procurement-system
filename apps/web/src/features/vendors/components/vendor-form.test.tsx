import type { VendorInput } from '@procurement/shared';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api-client';
import { renderPage } from '@/test/render';
import { VendorForm } from './vendor-form';

const draft = {
  code: '',
  name: '',
  contactPerson: '',
  email: '',
  phone: '',
  gstin: '',
  address: '',
  paymentTerms: 'NET_30',
  status: 'ACTIVE',
} as const;

function renderForm(onSubmit: (values: VendorInput) => Promise<unknown>) {
  renderPage(
    <VendorForm
      defaultValues={draft}
      submitLabel="Add vendor"
      pendingLabel="Adding…"
      cancelTo="/vendors"
      onSubmit={onSubmit}
    />,
    { role: 'ADMIN', path: '/vendors/new', route: '/vendors/new' },
  );
}

async function fillValidVendor() {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('Vendor code'), 'ven-099');
  await user.type(screen.getByLabelText('GSTIN'), '27aapfu0939f1zv');
  await user.type(screen.getByLabelText('Vendor name'), 'Kaveri Furniture Works');
  await user.type(screen.getByLabelText('Contact person'), 'Lakshmi Narayan');
  await user.type(screen.getByLabelText('Email'), 'lakshmi@example.com');
  await user.type(screen.getByLabelText('Phone'), '+91 98765 43003');
  await user.type(screen.getByLabelText('Address'), '88 Industrial Suburb, Bengaluru');
  return user;
}

describe('VendorForm', () => {
  it('shows field errors next to the fields and does not submit invalid input', async () => {
    const onSubmit = vi.fn(() => Promise.resolve());
    renderForm(onSubmit);

    await userEvent.type(screen.getByLabelText('GSTIN'), '27AAPFU0939F1ZW');
    await userEvent.click(screen.getByRole('button', { name: 'Add vendor' }));

    expect(await screen.findByText('Enter a valid 15-character GSTIN')).toBeInTheDocument();
    expect(screen.getByLabelText('GSTIN')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('GSTIN')).toHaveAccessibleDescription(
      'Enter a valid 15-character GSTIN',
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('links each hint to its field for screen readers', () => {
    renderForm(() => Promise.resolve());

    expect(screen.getByLabelText('GSTIN')).toHaveAccessibleDescription(
      '15 characters, e.g. 27AAPFU0939F1ZV',
    );
  });

  it('submits normalised values', async () => {
    const onSubmit = vi.fn(() => Promise.resolve());
    renderForm(onSubmit);

    const user = await fillValidVendor();
    await user.click(screen.getByRole('button', { name: 'Add vendor' }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ code: 'VEN-099', gstin: '27AAPFU0939F1ZV', status: 'ACTIVE' }),
    );
  });

  it('disables the button while saving', async () => {
    renderForm(() => new Promise(() => undefined));

    const user = await fillValidVendor();
    await user.click(screen.getByRole('button', { name: 'Add vendor' }));

    expect(await screen.findByRole('button', { name: 'Adding…' })).toBeDisabled();
  });

  it('shows a server field error on that field', async () => {
    const message = 'Vendor code VEN-099 is already in use';
    renderForm(() =>
      Promise.reject(
        new ApiError(409, 'CONFLICT', message, {
          formErrors: [],
          fieldErrors: { code: [message] },
        }),
      ),
    );

    const user = await fillValidVendor();
    await user.click(screen.getByRole('button', { name: 'Add vendor' }));

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.getByLabelText('Vendor code')).toHaveAttribute('aria-invalid', 'true');
  });

  it('shows other server errors above the form', async () => {
    renderForm(() => Promise.reject(new ApiError(0, 'INTERNAL_ERROR', 'Cannot reach the server.')));

    const user = await fillValidVendor();
    await user.click(screen.getByRole('button', { name: 'Add vendor' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server.');
  });

  it('leaves on Cancel when nothing was typed', async () => {
    renderForm(() => Promise.resolve());

    await userEvent.click(screen.getByRole('link', { name: 'Cancel' }));

    expect(await screen.findByText('Navigated away')).toBeInTheDocument();
  });

  it('asks before Cancel throws away typed changes', async () => {
    renderForm(() => Promise.resolve());
    await userEvent.type(screen.getByLabelText('Vendor name'), 'Kaveri');

    await userEvent.click(screen.getByRole('link', { name: 'Cancel' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Keep editing' }));
    expect(screen.getByLabelText('Vendor name')).toHaveValue('Kaveri');

    await userEvent.click(screen.getByRole('link', { name: 'Cancel' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Discard changes' }));
    expect(await screen.findByText('Navigated away')).toBeInTheDocument();
  });
});
