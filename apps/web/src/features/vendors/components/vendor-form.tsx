import {
  PAYMENT_TERMS,
  PAYMENT_TERMS_LABELS,
  RECORD_STATUSES,
  RECORD_STATUS_LABELS,
  type VendorInput,
  type VendorInputDraft,
  vendorInputSchema,
} from '@procurement/shared';
import { FormActions } from '@/components/form-actions';
import { Alert } from '@/components/ui/alert';
import { FormField } from '@/components/ui/form-field';
import { Input, NativeSelect, Textarea } from '@/components/ui/input';
import { useRecordForm } from '@/hooks/use-record-form';

interface VendorFormProps {
  defaultValues: VendorInputDraft;
  submitLabel: string;
  pendingLabel: string;
  /** Where Cancel goes. Leaving with unsaved changes asks first. */
  cancelTo: string;
  onSubmit: (values: VendorInput) => Promise<unknown>;
}

const TEXT_FIELDS = [
  { name: 'name', label: 'Vendor name', autoComplete: 'organization' },
  { name: 'contactPerson', label: 'Contact person', autoComplete: 'name' },
  { name: 'email', label: 'Email', autoComplete: 'email', type: 'email' },
  { name: 'phone', label: 'Phone', autoComplete: 'tel', type: 'tel' },
] as const;

const HINTS = {
  code: 'e.g. VEN-016. Letters, digits and hyphens.',
  gstin: '15 characters, e.g. 27AAPFU0939F1ZV',
  status: 'Inactive vendors cannot be used on new requisitions or orders.',
};

export function VendorForm({
  defaultValues,
  submitLabel,
  pendingLabel,
  cancelTo,
  onSubmit,
}: VendorFormProps) {
  const { form, submit, guard, fieldProps, errorOf, hintOf, serverError } = useRecordForm({
    schema: vendorInputSchema,
    defaultValues,
    hints: HINTS,
    onSubmit,
    fallbackError: 'Could not save the vendor',
  });

  return (
    <form noValidate onSubmit={(event) => void submit(event)} className="space-y-6">
      {serverError && <Alert>{serverError}</Alert>}

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="code" label="Vendor code" error={errorOf('code')} hint={hintOf('code')}>
          <Input className="uppercase" {...fieldProps('code')} {...form.register('code')} />
        </FormField>
        <FormField id="gstin" label="GSTIN" error={errorOf('gstin')} hint={hintOf('gstin')}>
          <Input
            className="uppercase"
            maxLength={15}
            {...fieldProps('gstin')}
            {...form.register('gstin')}
          />
        </FormField>
        {TEXT_FIELDS.map((field) => (
          <FormField
            key={field.name}
            id={field.name}
            label={field.label}
            error={errorOf(field.name)}
          >
            <Input
              type={'type' in field ? field.type : 'text'}
              autoComplete={field.autoComplete}
              {...fieldProps(field.name)}
              {...form.register(field.name)}
            />
          </FormField>
        ))}
        <FormField id="paymentTerms" label="Payment terms" error={errorOf('paymentTerms')}>
          <NativeSelect {...fieldProps('paymentTerms')} {...form.register('paymentTerms')}>
            {PAYMENT_TERMS.map((terms) => (
              <option key={terms} value={terms}>
                {PAYMENT_TERMS_LABELS[terms]}
              </option>
            ))}
          </NativeSelect>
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

      <FormField id="address" label="Address" error={errorOf('address')}>
        <Textarea rows={3} {...fieldProps('address')} {...form.register('address')} />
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
