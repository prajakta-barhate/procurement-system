import {
  type PurchaseOrderCreateDraft,
  type PurchaseOrderCreateInput,
  type RequisitionDetail,
  UNIT_OF_MEASURE_LABELS,
  addMoney,
  estimateLineTotal,
  purchaseOrderCreateSchema,
  todayIsoDate,
} from '@procurement/shared';
import { type Control, useWatch } from 'react-hook-form';
import { type Column, Table, tableCellClass } from '@/components/data-table/table';
import { FormActions } from '@/components/form-actions';
import { ErrorState, LoadingState } from '@/components/page-states';
import { Alert } from '@/components/ui/alert';
import { Card } from '@/components/ui/card';
import { FormField } from '@/components/ui/form-field';
import { Input, NativeSelect, Textarea } from '@/components/ui/input';
import { mutedTextVariants } from '@/components/ui/variants';
import { useRecordForm } from '@/hooks/use-record-form';
import { formatMoney } from '@/lib/format';
import { useActiveVendors } from '@/features/vendors/api';

interface VendorOption {
  id: string;
  code: string;
  name: string;
}

type FormControl = Control<PurchaseOrderCreateDraft, unknown, PurchaseOrderCreateInput>;
type RequisitionLine = RequisitionDetail['lines'][number];

const HINTS = {
  vendorId: 'Only active vendors can receive orders.',
  expectedDeliveryDate: 'Optional. Today or later, as agreed with the vendor.',
  notes: 'Optional. Printed on the order, e.g. delivery instructions.',
};

/** Starts from the requisition: its preferred vendor (if still active) and its estimates. */
function toDraft(
  requisition: RequisitionDetail,
  vendors: readonly VendorOption[],
): PurchaseOrderCreateDraft {
  const preferred = requisition.preferredVendor;
  const preferredIsActive = preferred && vendors.some((vendor) => vendor.id === preferred.id);
  return {
    requisitionId: requisition.id,
    vendorId: preferredIsActive ? preferred.id : '',
    expectedDeliveryDate: requisition.requiredBy >= todayIsoDate() ? requisition.requiredBy : '',
    notes: '',
    lines: requisition.lines.map((line) => ({
      requisitionLineId: line.id,
      unitPrice: line.estimatedUnitPrice,
    })),
  };
}

function LineTotal({
  control,
  index,
  quantity,
}: {
  control: FormControl;
  index: number;
  quantity: string;
}) {
  const price = useWatch({ control, name: `lines.${index}.unitPrice` });
  const total = estimateLineTotal(quantity, price);
  return total ? formatMoney(total) : '—';
}

function OrderTotal({
  control,
  quantities,
  colSpan,
}: {
  control: FormControl;
  quantities: readonly string[];
  colSpan: number;
}) {
  const lines = useWatch({ control, name: 'lines' });
  const total = addMoney(
    lines.map((line, index) => estimateLineTotal(quantities[index] ?? '0', line.unitPrice) ?? '0'),
  );
  return (
    <tr>
      <td colSpan={colSpan} className={`${tableCellClass} text-right font-medium`}>
        Order total
      </td>
      <td
        className={`${tableCellClass} text-right font-medium whitespace-nowrap tabular-nums`}
        aria-live="polite"
      >
        {formatMoney(total)}
      </td>
    </tr>
  );
}

interface PurchaseOrderFormProps {
  requisition: RequisitionDetail;
  /** Where Cancel goes. Leaving with unsaved changes asks first. */
  cancelTo: string;
  onSubmit: (values: PurchaseOrderCreateInput) => Promise<unknown>;
}

function PurchaseOrderFormFields({
  requisition,
  vendors,
  cancelTo,
  onSubmit,
}: PurchaseOrderFormProps & { vendors: readonly VendorOption[] }) {
  const { form, submit, guard, fieldProps, errorOf, hintOf, serverError } = useRecordForm({
    schema: purchaseOrderCreateSchema,
    defaultValues: toDraft(requisition, vendors),
    hints: HINTS,
    onSubmit,
    fallbackError: 'Could not raise the purchase order',
  });

  const columns: Column<RequisitionLine>[] = [
    {
      id: 'item',
      header: 'Item',
      cell: (line) => (
        <span className="flex flex-wrap items-center gap-2">
          {line.item.name}
          <span className={`font-mono ${mutedTextVariants({ size: 'xs' })}`}>{line.item.code}</span>
        </span>
      ),
      className: 'pt-5',
    },
    {
      id: 'quantity',
      header: 'Quantity',
      cell: (line) => `${line.quantity} ${UNIT_OF_MEASURE_LABELS[line.item.unitOfMeasure]}`,
      className: 'pt-5 whitespace-nowrap tabular-nums',
    },
    {
      id: 'estimate',
      header: 'Estimate',
      cell: (line) => formatMoney(line.estimatedUnitPrice),
      className: 'pt-5 text-right whitespace-nowrap tabular-nums',
    },
    {
      id: 'price',
      header: 'Agreed unit price (₹)',
      className: 'w-40',
      cell: (_line, index) => {
        const name = `lines.${index}.unitPrice` as const;
        return (
          <FormField
            id={name}
            label={`Agreed unit price, line ${String(index + 1)}`}
            error={errorOf(name)}
            labelHidden
          >
            <Input
              inputMode="decimal"
              autoComplete="off"
              {...fieldProps(name)}
              {...form.register(name)}
            />
          </FormField>
        );
      },
    },
    {
      id: 'total',
      header: 'Line total',
      className: 'pt-5 text-right whitespace-nowrap tabular-nums',
      cell: (line, index) => (
        <LineTotal control={form.control} index={index} quantity={line.quantity} />
      ),
    },
  ];

  return (
    <form noValidate onSubmit={(event) => void submit(event)} className="space-y-6">
      {serverError && <Alert>{serverError}</Alert>}

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="vendorId"
          label="Vendor"
          error={errorOf('vendorId')}
          hint={hintOf('vendorId')}
        >
          <NativeSelect {...fieldProps('vendorId')} {...form.register('vendorId')}>
            <option value="">Choose a vendor</option>
            {vendors.map((vendor) => (
              <option key={vendor.id} value={vendor.id}>
                {vendor.name} ({vendor.code})
              </option>
            ))}
          </NativeSelect>
        </FormField>
        <FormField
          id="expectedDeliveryDate"
          label="Expected delivery (optional)"
          error={errorOf('expectedDeliveryDate')}
          hint={hintOf('expectedDeliveryDate')}
        >
          <Input
            type="date"
            min={todayIsoDate()}
            {...fieldProps('expectedDeliveryDate')}
            {...form.register('expectedDeliveryDate')}
          />
        </FormField>
      </div>

      <FormField
        id="notes"
        label="Notes for the vendor"
        error={errorOf('notes')}
        hint={hintOf('notes')}
      >
        <Textarea rows={2} {...fieldProps('notes')} {...form.register('notes')} />
      </FormField>

      <section aria-labelledby="order-lines-heading" className="space-y-3">
        <h2 id="order-lines-heading" className="font-medium">
          Items
        </h2>
        <Card padding="none">
          <Table
            caption={`Items to order for ${requisition.number}`}
            columns={columns}
            rowKey={(line) => line.id}
            rows={requisition.lines}
            footer={
              <OrderTotal
                control={form.control}
                quantities={requisition.lines.map((line) => line.quantity)}
                colSpan={columns.length - 1}
              />
            }
          />
        </Card>
        <p className={mutedTextVariants({ size: 'xs' })}>
          Every line of the requisition is ordered, in the quantity approved. Change a price if the
          vendor quoted differently; the saved order shows the totals the server computed.
        </p>
      </section>

      <FormActions
        cancelTo={cancelTo}
        submitLabel="Raise purchase order"
        pendingLabel="Raising…"
        isSubmitting={form.formState.isSubmitting}
        guard={guard}
      />
    </form>
  );
}

/** The order form for an approved requisition; loads the active vendors first. */
export function PurchaseOrderForm(props: PurchaseOrderFormProps) {
  const vendors = useActiveVendors();
  if (vendors.isPending) return <LoadingState label="Loading vendors…" />;
  if (vendors.isError) {
    return (
      <ErrorState
        title="Could not load vendors"
        error={vendors.error}
        onRetry={() => void vendors.refetch()}
      />
    );
  }
  return <PurchaseOrderFormFields {...props} vendors={vendors.data.data} />;
}
