import { type RequisitionDetail, type RequisitionInput, todayIsoDate } from '@procurement/shared';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api-client';
import { jsonResponse, mockFetch, pageOf } from '@/test/fetch-mock';
import { renderPage } from '@/test/render';
import { paper, sugar, testRequisition, vendor } from '../test-data';
import { RequisitionForm } from './requisition-form';

const nextWeek = todayIsoDate(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000));

function mockOptions() {
  return mockFetch((url) =>
    url.startsWith('/api/vendors')
      ? jsonResponse(pageOf([vendor]))
      : jsonResponse(pageOf([paper, sugar])),
  );
}

function renderForm({
  onSubmit = () => Promise.resolve(),
  requisition,
}: {
  onSubmit?: (values: RequisitionInput) => Promise<unknown>;
  requisition?: RequisitionDetail;
} = {}) {
  renderPage(
    <RequisitionForm
      {...(requisition && { requisition })}
      submitLabel="Save draft"
      pendingLabel="Saving…"
      cancelTo="/requisitions"
      onSubmit={onSubmit}
    />,
    { role: 'REQUESTER', path: '/requisitions/new', route: '/requisitions/new' },
  );
}

async function fillHeader() {
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText('Required by'), nextWeek);
  await user.type(screen.getByLabelText('Justification'), 'Paper for the monthly reports');
  return user;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('RequisitionForm', () => {
  it('prefills price and unit from the chosen item, shows totals and submits clean values', async () => {
    mockOptions();
    const onSubmit = vi.fn(() => Promise.resolve());
    renderForm({ onSubmit });
    const user = await fillHeader();

    await user.selectOptions(screen.getByLabelText('Item, line 1'), paper.id);
    await user.type(screen.getByLabelText('Quantity, line 1'), '3');
    await user.click(screen.getByRole('button', { name: 'Add line' }));
    await user.selectOptions(screen.getByLabelText('Item, line 2'), sugar.id);
    await user.type(screen.getByLabelText('Quantity, line 2'), '2.5');
    await user.selectOptions(screen.getByLabelText('Preferred vendor (optional)'), vendor.id);

    expect(screen.getByLabelText('Unit price, line 1')).toHaveValue('285.00');
    const table = screen.getByRole('table', { name: 'Requisition lines' });
    expect(within(table).getByText('Kilograms (kg)')).toBeInTheDocument();
    expect(within(table).getByText('₹855.00')).toBeInTheDocument();
    expect(within(table).getByText('₹115.00')).toBeInTheDocument();
    expect(within(table).getByText('₹970.00')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Save draft' }));

    expect(onSubmit).toHaveBeenCalledWith({
      requiredBy: nextWeek,
      justification: 'Paper for the monthly reports',
      preferredVendorId: vendor.id,
      lines: [
        { itemId: paper.id, quantity: '3', estimatedUnitPrice: '285.00' },
        { itemId: sugar.id, quantity: '2.5', estimatedUnitPrice: '46.00' },
      ],
    });
  });

  it('allows whole numbers only for counted units, and each item once', async () => {
    mockOptions();
    const onSubmit = vi.fn(() => Promise.resolve());
    renderForm({ onSubmit });
    const user = await fillHeader();

    await user.selectOptions(screen.getByLabelText('Item, line 1'), paper.id);
    await user.type(screen.getByLabelText('Quantity, line 1'), '1.5');
    await user.click(screen.getByRole('button', { name: 'Add line' }));
    await user.selectOptions(screen.getByLabelText('Item, line 2'), paper.id);
    await user.type(screen.getByLabelText('Quantity, line 2'), '1');
    await user.click(screen.getByRole('button', { name: 'Save draft' }));

    expect(await screen.findByText('Whole numbers only for this unit')).toBeInTheDocument();
    expect(screen.getByLabelText('Quantity, line 1')).toHaveAccessibleDescription(
      'Whole numbers only for this unit',
    );
    expect(screen.getByText('This item is already on another line')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('can save a draft with no lines', async () => {
    mockOptions();
    const onSubmit = vi.fn(() => Promise.resolve());
    renderForm({ onSubmit });
    const user = await fillHeader();

    await user.click(screen.getByRole('button', { name: 'Remove line 1' }));
    expect(screen.getByText('No items yet')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save draft' }));

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ lines: [] }));
  });

  it('shows a server error on the line it belongs to', async () => {
    mockOptions();
    const message = 'Item ITM-006 is inactive';
    renderForm({
      onSubmit: () =>
        Promise.reject(
          new ApiError(409, 'CONFLICT', message, {
            formErrors: [],
            fieldErrors: { 'lines.0.itemId': [message] },
          }),
        ),
    });
    const user = await fillHeader();
    await user.selectOptions(screen.getByLabelText('Item, line 1'), paper.id);
    await user.type(screen.getByLabelText('Quantity, line 1'), '2');

    await user.click(screen.getByRole('button', { name: 'Save draft' }));

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.getByLabelText('Item, line 1')).toHaveAttribute('aria-invalid', 'true');
  });

  it('keeps an item that became inactive since the draft was saved', async () => {
    mockOptions();
    const requisition = testRequisition();
    const retired = {
      id: '0a5e4f0e-0006-4000-8000-000000000009',
      item: {
        id: '0a5e4f0e-0004-4000-8000-000000000099',
        code: 'ITM-099',
        name: 'Old toner',
        unitOfMeasure: 'NOS' as const,
        status: 'INACTIVE' as const,
      },
      quantity: '1',
      estimatedUnitPrice: '3450.00',
      lineTotal: '3450.00',
    };
    renderForm({ requisition: { ...requisition, lines: [retired] } });

    const select = await screen.findByLabelText('Item, line 1');
    expect(select).toHaveDisplayValue('Old toner (ITM-099), inactive');
    expect(screen.getByLabelText('Required by')).toHaveValue(requisition.requiredBy);
  });

  it('explains when items and vendors cannot be loaded', async () => {
    mockFetch(() => jsonResponse({ error: { code: 'INTERNAL_ERROR', message: 'Down' } }, 500));
    renderForm();

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load items and vendors');
  });
});
