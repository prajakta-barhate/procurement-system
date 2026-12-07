import type { ItemInput } from '@procurement/shared';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api-client';
import { renderPage } from '@/test/render';
import { ItemForm } from './item-form';

const draft = {
  code: '',
  name: '',
  description: '',
  category: 'PACKAGING',
  unitOfMeasure: 'NOS',
  estimatedUnitPrice: '',
  status: 'ACTIVE',
} as const;

function renderForm(onSubmit: (values: ItemInput) => Promise<unknown> = () => Promise.resolve()) {
  renderPage(
    <ItemForm
      defaultValues={draft}
      submitLabel="Add item"
      pendingLabel="Adding…"
      cancelTo="/items"
      onSubmit={onSubmit}
    />,
    { role: 'ADMIN', path: '/items/new', route: '/items/new' },
  );
}

async function fillValidItem() {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('Item code'), 'itm-099');
  await user.type(screen.getByLabelText('Item name'), 'Printer toner');
  await user.selectOptions(screen.getByLabelText('Category'), 'LAB_SUPPLIES');
  await user.type(screen.getByLabelText('Estimated unit price (₹)'), '3450.5');
  return user;
}

describe('ItemForm', () => {
  it('submits normalised values with the price as a string', async () => {
    const onSubmit = vi.fn(() => Promise.resolve());
    renderForm(onSubmit);

    const user = await fillValidItem();
    await user.click(screen.getByRole('button', { name: 'Add item' }));

    expect(onSubmit).toHaveBeenCalledWith({
      code: 'ITM-099',
      name: 'Printer toner',
      description: '',
      category: 'LAB_SUPPLIES',
      unitOfMeasure: 'NOS',
      estimatedUnitPrice: '3450.5',
      status: 'ACTIVE',
    });
  });

  it('rejects a price with more than 2 decimals or of zero', async () => {
    const onSubmit = vi.fn(() => Promise.resolve());
    renderForm(onSubmit);
    const user = await fillValidItem();
    const price = screen.getByLabelText('Estimated unit price (₹)');

    await user.clear(price);
    await user.type(price, '12.345');
    await user.click(screen.getByRole('button', { name: 'Add item' }));
    expect(
      await screen.findByText('Enter an amount in rupees with up to 2 decimal places'),
    ).toBeInTheDocument();

    await user.clear(price);
    await user.type(price, '0');
    await user.click(screen.getByRole('button', { name: 'Add item' }));
    expect(await screen.findByText('Enter an amount above zero')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('explains the quantity rule of the chosen unit', async () => {
    renderForm();
    const unit = screen.getByLabelText('Unit of measure');
    expect(unit).toHaveAccessibleDescription('Quantities on requisitions: whole numbers only.');

    await userEvent.selectOptions(unit, 'KG');

    expect(unit).toHaveAccessibleDescription(
      'Quantities on requisitions: up to 3 decimal places, e.g. 2.5.',
    );
  });

  it('shows a duplicate code from the server on the code field', async () => {
    const message = 'Item code ITM-099 is already in use';
    renderForm(() =>
      Promise.reject(
        new ApiError(409, 'CONFLICT', message, {
          formErrors: [],
          fieldErrors: { code: [message] },
        }),
      ),
    );

    const user = await fillValidItem();
    await user.click(screen.getByRole('button', { name: 'Add item' }));

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.getByLabelText('Item code')).toHaveAttribute('aria-invalid', 'true');
  });

  it('asks before Cancel throws away typed changes', async () => {
    renderForm();
    await userEvent.type(screen.getByLabelText('Item name'), 'Draft');

    await userEvent.click(screen.getByRole('link', { name: 'Cancel' }));

    expect(await screen.findByRole('alertdialog')).toHaveTextContent('Discard unsaved changes?');
  });
});
