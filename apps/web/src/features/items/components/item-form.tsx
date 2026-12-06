import {
  ITEM_CATEGORIES,
  ITEM_CATEGORY_LABELS,
  type ItemInput,
  type ItemInputDraft,
  RECORD_STATUSES,
  RECORD_STATUS_LABELS,
  UNITS_OF_MEASURE,
  UNIT_OF_MEASURE_LABELS,
  describeQuantityRule,
  itemInputSchema,
} from '@procurement/shared';
import { FormActions } from '@/components/form-actions';
import { Alert } from '@/components/ui/alert';
import { FormField } from '@/components/ui/form-field';
import { Input, NativeSelect, Textarea } from '@/components/ui/input';
import { useRecordForm } from '@/hooks/use-record-form';

interface ItemFormProps {
  defaultValues: ItemInputDraft;
  submitLabel: string;
  pendingLabel: string;
  /** Where Cancel goes. Leaving with unsaved changes asks first. */
  cancelTo: string;
  onSubmit: (values: ItemInput) => Promise<unknown>;
}

function itemHints({ unitOfMeasure }: ItemInputDraft) {
  return {
    code: 'e.g. ITM-031. Letters, digits and hyphens.',
    unitOfMeasure: `Quantities on requisitions: ${describeQuantityRule(unitOfMeasure).toLowerCase()}.`,
    estimatedUnitPrice: 'In rupees, up to 2 decimals, e.g. 1250.50. Used to estimate requisitions.',
    status: 'Inactive items cannot be added to new requisitions.',
  };
}

export function ItemForm({
  defaultValues,
  submitLabel,
  pendingLabel,
  cancelTo,
  onSubmit,
}: ItemFormProps) {
  const { form, submit, guard, fieldProps, errorOf, hintOf, serverError } = useRecordForm({
    schema: itemInputSchema,
    defaultValues,
    hints: itemHints,
    onSubmit,
    fallbackError: 'Could not save the item',
  });

  return (
    <form noValidate onSubmit={(event) => void submit(event)} className="space-y-6">
      {serverError && <Alert>{serverError}</Alert>}

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="code" label="Item code" error={errorOf('code')} hint={hintOf('code')}>
          <Input className="uppercase" {...fieldProps('code')} {...form.register('code')} />
        </FormField>
        <FormField id="name" label="Item name" error={errorOf('name')}>
          <Input {...fieldProps('name')} {...form.register('name')} />
        </FormField>
        <FormField id="category" label="Category" error={errorOf('category')}>
          <NativeSelect {...fieldProps('category')} {...form.register('category')}>
            {ITEM_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {ITEM_CATEGORY_LABELS[category]}
              </option>
            ))}
          </NativeSelect>
        </FormField>
        <FormField
          id="unitOfMeasure"
          label="Unit of measure"
          error={errorOf('unitOfMeasure')}
          hint={hintOf('unitOfMeasure')}
        >
          <NativeSelect {...fieldProps('unitOfMeasure')} {...form.register('unitOfMeasure')}>
            {UNITS_OF_MEASURE.map((unit) => (
              <option key={unit} value={unit}>
                {UNIT_OF_MEASURE_LABELS[unit]}
              </option>
            ))}
          </NativeSelect>
        </FormField>
        <FormField
          id="estimatedUnitPrice"
          label="Estimated unit price (₹)"
          error={errorOf('estimatedUnitPrice')}
          hint={hintOf('estimatedUnitPrice')}
        >
          <Input
            inputMode="decimal"
            autoComplete="off"
            {...fieldProps('estimatedUnitPrice')}
            {...form.register('estimatedUnitPrice')}
          />
        </FormField>
        <FormField id="status" label="Status" error={errorOf('status')} hint={hintOf('status')}>
          <NativeSelect {...fieldProps('status')} {...form.register('status')}>
            {RECORD_STATUSES.map((status) => (
              <option key={status} value={status}>
                {RECORD_STATUS_LABELS[status]}
              </option>
            ))}
          </NativeSelect>
        </FormField>
      </div>

      <FormField id="description" label="Description (optional)" error={errorOf('description')}>
        <Textarea rows={3} {...fieldProps('description')} {...form.register('description')} />
      </FormField>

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
