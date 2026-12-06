import {
  MAX_REQUISITION_LINES,
  type RecordStatus,
  type RequisitionDetail,
  type RequisitionFormDraft,
  type RequisitionInput,
  UNIT_OF_MEASURE_LABELS,
  type UnitOfMeasure,
  addMoney,
  estimateLineTotal,
  requisitionFormSchema,
  todayIsoDate,
} from '@procurement/shared';
import { Plus, Trash2 } from 'lucide-react';
import { useMemo } from 'react';
import { type Control, useFieldArray, useWatch } from 'react-hook-form';
import { type Column, Table, tableCellClass } from '@/components/data-table/table';
import { FormActions } from '@/components/form-actions';
import { EmptyState, ErrorState, LoadingState } from '@/components/page-states';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { FormField } from '@/components/ui/form-field';
import { Input, NativeSelect, Textarea } from '@/components/ui/input';
import { mutedTextVariants } from '@/components/ui/variants';
import { useRecordForm } from '@/hooks/use-record-form';
import { formatMoney } from '@/lib/format';
import { useActiveItems } from '@/features/items/api';
import { useActiveVendors } from '@/features/vendors/api';

interface ItemOption {
  id: string;
  code: string;
  name: string;
  unitOfMeasure: UnitOfMeasure;
  status: RecordStatus;
  /** Prefills the line's price; absent for an item kept from an earlier save. */
  estimatedUnitPrice?: string;
}

interface VendorOption {
  id: string;
  code: string;
  name: string;
  status: RecordStatus;
}

type LineDraft = RequisitionFormDraft['lines'][number];
type FormControl = Control<RequisitionFormDraft, unknown, RequisitionInput>;

const EMPTY_LINE: LineDraft = { itemId: '', quantity: '', estimatedUnitPrice: '' };

const HINTS = {
  requiredBy: 'Today or later.',
  justification: 'Why these goods are needed. Approvers read this.',
  preferredVendorId: 'Optional. The purchase officer chooses the final vendor.',
};

/** The form's starting values: a new requisition has one empty line. */
function toDraft(requisition: RequisitionDetail | undefined): RequisitionFormDraft {
  if (!requisition) {
    return { requiredBy: '', justification: '', preferredVendorId: '', lines: [EMPTY_LINE] };
  }
  return {
    requiredBy: requisition.requiredBy,
    justification: requisition.justification,
    preferredVendorId: requisition.preferredVendor?.id ?? '',
    lines: requisition.lines.map((line) => ({
      itemId: line.item.id,
      quantity: line.quantity,
      estimatedUnitPrice: line.estimatedUnitPrice,
      unitOfMeasure: line.item.unitOfMeasure,
    })),
  };
}

/** Active records plus those already chosen on the requisition, even if inactive now. */
function withCurrent<T extends { id: string }>(active: readonly T[], current: readonly T[]): T[] {
  const ids = new Set(active.map((option) => option.id));
  return [...active, ...current.filter((option) => !ids.has(option.id))];
}

function optionLabel(option: { name: string; code: string; status: RecordStatus }): string {
  const label = `${option.name} (${option.code})`;
  return option.status === 'ACTIVE' ? label : `${label}, inactive`;
}

function LineUnit({ control, index }: { control: FormControl; index: number }) {
  const unit = useWatch({ control, name: `lines.${index}.unitOfMeasure` });
  return unit ? UNIT_OF_MEASURE_LABELS[unit] : '—';
}

function LineTotal({ control, index }: { control: FormControl; index: number }) {
  const [quantity, price] = useWatch({
    control,
    name: [`lines.${index}.quantity`, `lines.${index}.estimatedUnitPrice`],
  });
  const total = estimateLineTotal(quantity, price);
  return total ? formatMoney(total) : '—';
}

function EstimatedTotal({ control }: { control: FormControl }) {
  const lines = useWatch({ control, name: 'lines' });
  const total = addMoney(
    lines.map((line) => estimateLineTotal(line.quantity, line.estimatedUnitPrice) ?? '0'),
  );
  return (
    <tr>
      <td colSpan={4} className={`${tableCellClass} text-right`}>
        Estimated total
      </td>
      <td className={`${tableCellClass} text-right tabular-nums`} aria-live="polite">
        {formatMoney(total)}
      </td>
      <td />
    </tr>
  );
}

interface RequisitionFormProps {
  /** The requisition being edited; omit to create one. */
  requisition?: RequisitionDetail;
  submitLabel: string;
  pendingLabel: string;
  /** Where Cancel goes. Leaving with unsaved changes asks first. */
  cancelTo: string;
  onSubmit: (values: RequisitionInput) => Promise<unknown>;
}

interface FieldsProps extends RequisitionFormProps {
  items: ItemOption[];
  vendors: VendorOption[];
}

function RequisitionFormFields({
  requisition,
  items,
  vendors,
  submitLabel,
  pendingLabel,
  cancelTo,
  onSubmit,
}: FieldsProps) {
  const { form, submit, guard, fieldProps, errorOf, hintOf, serverError } = useRecordForm({
    schema: requisitionFormSchema,
    defaultValues: toDraft(requisition),
    hints: HINTS,
    onSubmit,
    fallbackError: 'Could not save the requisition',
  });
  const lines = useFieldArray({ control: form.control, name: 'lines' });
  const itemsById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);

  /** A chosen item sets the line's unit and suggests its estimated price. */
  const chooseItem = (index: number, itemId: string) => {
    const item = itemsById.get(itemId);
    const options = { shouldDirty: true, shouldValidate: form.formState.isSubmitted };
    form.setValue(`lines.${index}.unitOfMeasure`, item?.unitOfMeasure, options);
    if (item?.estimatedUnitPrice) {
      form.setValue(`lines.${index}.estimatedUnitPrice`, item.estimatedUnitPrice, options);
    }
    if (form.formState.isSubmitted) void form.trigger(`lines.${index}.quantity`);
  };

  const lineField = (index: number, field: keyof typeof EMPTY_LINE, label: string) => {
    const name = `lines.${index}.${field}` as const;
    return { name, label: `${label}, line ${String(index + 1)}`, error: errorOf(name) };
  };

  const columns: Column<{ id: string }>[] = [
    {
      id: 'item',
      header: 'Item',
      className: 'min-w-64',
      cell: (_line, index) => {
        const { name, label, error } = lineField(index, 'itemId', 'Item');
        return (
          <FormField id={name} label={label} error={error} labelHidden>
            <NativeSelect
              {...fieldProps(name)}
              {...form.register(name, {
                onChange: (event: React.ChangeEvent<HTMLSelectElement>) => {
                  chooseItem(index, event.target.value);
                },
              })}
            >
              <option value="">Choose an item</option>
              {items.map((item) => (
                <option key={item.id} value={item.id}>
                  {optionLabel(item)}
                </option>
              ))}
            </NativeSelect>
          </FormField>
        );
      },
    },
    {
      id: 'quantity',
      header: 'Quantity',
      className: 'w-32',
      cell: (_line, index) => {
        const { name, label, error } = lineField(index, 'quantity', 'Quantity');
        return (
          <FormField id={name} label={label} error={error} labelHidden>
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
      id: 'unit',
      header: 'Unit',
      className: 'pt-5 whitespace-nowrap',
      cell: (_line, index) => <LineUnit control={form.control} index={index} />,
    },
    {
      id: 'price',
      header: 'Est. unit price (₹)',
      className: 'w-36',
      cell: (_line, index) => {
        const { name, label, error } = lineField(index, 'estimatedUnitPrice', 'Unit price');
        return (
          <FormField id={name} label={label} error={error} labelHidden>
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
      cell: (_line, index) => <LineTotal control={form.control} index={index} />,
    },
    {
      id: 'remove',
      header: 'Remove',
      className: 'w-12 text-right',
      cell: (_line, index) => (
        <Button
          variant="danger-ghost"
          size="icon"
          aria-label={`Remove line ${String(index + 1)}`}
          onClick={() => {
            lines.remove(index);
          }}
        >
          <Trash2 aria-hidden className="size-4" />
        </Button>
      ),
    },
  ];

  const canAddLine = lines.fields.length < MAX_REQUISITION_LINES;

  return (
    <form noValidate onSubmit={(event) => void submit(event)} className="space-y-6">
      {serverError && <Alert>{serverError}</Alert>}

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="requiredBy"
          label="Required by"
          error={errorOf('requiredBy')}
          hint={hintOf('requiredBy')}
        >
          <Input
            type="date"
            min={todayIsoDate()}
            {...fieldProps('requiredBy')}
            {...form.register('requiredBy')}
          />
        </FormField>
        <FormField
          id="preferredVendorId"
          label="Preferred vendor (optional)"
          error={errorOf('preferredVendorId')}
          hint={hintOf('preferredVendorId')}
        >
          <NativeSelect
            {...fieldProps('preferredVendorId')}
            {...form.register('preferredVendorId')}
          >
            <option value="">No preference</option>
            {vendors.map((vendor) => (
              <option key={vendor.id} value={vendor.id}>
                {optionLabel(vendor)}
              </option>
            ))}
          </NativeSelect>
        </FormField>
      </div>

      <FormField
        id="justification"
        label="Justification"
        error={errorOf('justification')}
        hint={hintOf('justification')}
      >
        <Textarea rows={3} {...fieldProps('justification')} {...form.register('justification')} />
      </FormField>

      <section aria-labelledby="lines-heading" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 id="lines-heading" className="font-medium">
            Items
          </h2>
          <Button
            variant="outline"
            size="sm"
            disabled={!canAddLine}
            onClick={() => {
              lines.append(EMPTY_LINE);
            }}
          >
            <Plus aria-hidden className="size-4" />
            Add line
          </Button>
        </div>
        <Card padding="none">
          {lines.fields.length === 0 ? (
            <EmptyState
              title="No items yet"
              description="A draft can be saved without items, but it needs at least one to be submitted."
            />
          ) : (
            <Table
              caption="Requisition lines"
              columns={columns}
              rowKey={(line) => line.id}
              rows={lines.fields}
              footer={<EstimatedTotal control={form.control} />}
            />
          )}
        </Card>
        <p className={mutedTextVariants({ size: 'xs' })}>
          Totals here are estimates; the saved requisition shows the amounts the server computed. Up
          to {MAX_REQUISITION_LINES} lines, each item once.
        </p>
      </section>

      <FormActions
        cancelTo={cancelTo}
        submitLabel={submitLabel}
        pendingLabel={pendingLabel}
        isSubmitting={form.formState.isSubmitting}
        guard={guard}
      />
    </form>
  );
}

/** Create/edit form for a requisition; loads the item and vendor choices first. */
export function RequisitionForm(props: RequisitionFormProps) {
  const activeItems = useActiveItems();
  const activeVendors = useActiveVendors();
  const current = props.requisition;
  const items = useMemo(
    () =>
      withCurrent<ItemOption>(
        activeItems.data?.data ?? [],
        current?.lines.map((line) => line.item) ?? [],
      ),
    [activeItems.data, current],
  );
  const vendors = useMemo(
    () =>
      withCurrent<VendorOption>(
        activeVendors.data?.data ?? [],
        current?.preferredVendor ? [current.preferredVendor] : [],
      ),
    [activeVendors.data, current],
  );

  if (activeItems.isPending || activeVendors.isPending) {
    return <LoadingState label="Loading items and vendors…" />;
  }
  const error = activeItems.error ?? activeVendors.error;
  if (error) {
    return (
      <ErrorState
        title="Could not load items and vendors"
        error={error}
        onRetry={() => {
          void activeItems.refetch();
          void activeVendors.refetch();
        }}
      />
    );
  }
  return <RequisitionFormFields {...props} items={items} vendors={vendors} />;
}
