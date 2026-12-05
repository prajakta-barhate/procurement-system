import { zodResolver } from '@hookform/resolvers/zod';
import {
  PAYMENT_TERMS,
  PAYMENT_TERMS_LABELS,
  RECORD_STATUSES,
  RECORD_STATUS_LABELS,
  type VendorInput,
  type VendorInputDraft,
  vendorInputSchema,
} from '@procurement/shared';
import { type FieldPath, useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/form-field';
import { Input, NativeSelect, Textarea } from '@/components/ui/input';
import { ApiError } from '@/lib/api-client';

interface VendorFormProps {
  defaultValues: VendorInputDraft;
  submitLabel: string;
  pendingLabel: string;
  /** Where Cancel goes. */
  cancelTo: string;
  onSubmit: (values: VendorInput) => Promise<unknown>;
}

const TEXT_FIELDS = [
  { name: 'name', label: 'Vendor name', autoComplete: 'organization' },
  { name: 'contactPerson', label: 'Contact person', autoComplete: 'name' },
  { name: 'email', label: 'Email', autoComplete: 'email', type: 'email' },
  { name: 'phone', label: 'Phone', autoComplete: 'tel', type: 'tel' },
] as const;

function isFormField(name: string): name is FieldPath<VendorInputDraft> {
  return name in vendorInputSchema.shape;
}

export function VendorForm({
  defaultValues,
  submitLabel,
  pendingLabel,
  cancelTo,
  onSubmit,
}: VendorFormProps) {
  const form = useForm<VendorInputDraft, unknown, VendorInput>({
    resolver: zodResolver(vendorInputSchema),
    defaultValues,
  });
  const { errors, isSubmitting } = form.formState;

  const submit = form.handleSubmit(async (values) => {
    try {
      await onSubmit(values);
    } catch (error) {
      const fieldErrors = error instanceof ApiError ? error.fieldErrors : {};
      const shown = Object.entries(fieldErrors).filter(([field]) => isFormField(field));
      for (const [field, message] of shown) {
        if (isFormField(field)) form.setError(field, { message }, { shouldFocus: true });
      }
      if (shown.length === 0) {
        form.setError('root.server', {
          message: error instanceof Error ? error.message : 'Could not save the vendor',
        });
      }
    }
  });

  const describedBy = (name: string) =>
    errors[name as keyof typeof errors] ? `${name}-error` : undefined;
  const invalid = (name: string) => Boolean(errors[name as keyof typeof errors]);

  return (
    <form noValidate onSubmit={(event) => void submit(event)} className="space-y-6">
      {errors.root?.server && (
        <p
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800"
        >
          {errors.root.server.message}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="code"
          label="Vendor code"
          error={errors.code?.message}
          hint="e.g. VEN-016. Letters, digits and hyphens."
        >
          <Input
            id="code"
            className="uppercase"
            aria-invalid={invalid('code')}
            aria-describedby={describedBy('code')}
            {...form.register('code')}
          />
        </FormField>
        <FormField
          id="gstin"
          label="GSTIN"
          error={errors.gstin?.message}
          hint="15 characters, e.g. 27AAPFU0939F1ZV"
        >
          <Input
            id="gstin"
            className="uppercase"
            maxLength={15}
            aria-invalid={invalid('gstin')}
            aria-describedby={describedBy('gstin')}
            {...form.register('gstin')}
          />
        </FormField>
        {TEXT_FIELDS.map((field) => (
          <FormField
            key={field.name}
            id={field.name}
            label={field.label}
            error={errors[field.name]?.message}
          >
            <Input
              id={field.name}
              type={'type' in field ? field.type : 'text'}
              autoComplete={field.autoComplete}
              aria-invalid={invalid(field.name)}
              aria-describedby={describedBy(field.name)}
              {...form.register(field.name)}
            />
          </FormField>
        ))}
        <FormField id="paymentTerms" label="Payment terms" error={errors.paymentTerms?.message}>
          <NativeSelect
            id="paymentTerms"
            aria-invalid={invalid('paymentTerms')}
            {...form.register('paymentTerms')}
          >
            {PAYMENT_TERMS.map((terms) => (
              <option key={terms} value={terms}>
                {PAYMENT_TERMS_LABELS[terms]}
              </option>
            ))}
          </NativeSelect>
        </FormField>
        <FormField
          id="status"
          label="Status"
          error={errors.status?.message}
          hint="Inactive vendors cannot be used on new requisitions or orders."
        >
          <NativeSelect id="status" {...form.register('status')}>
            {RECORD_STATUSES.map((status) => (
              <option key={status} value={status}>
                {RECORD_STATUS_LABELS[status]}
              </option>
            ))}
          </NativeSelect>
        </FormField>
      </div>

      <FormField id="address" label="Address" error={errors.address?.message}>
        <Textarea
          id="address"
          rows={3}
          aria-invalid={invalid('address')}
          aria-describedby={describedBy('address')}
          {...form.register('address')}
        />
      </FormField>

      <div className="flex justify-end gap-2">
        <Link
          to={cancelTo}
          className="inline-flex h-10 items-center rounded-md px-4 text-sm font-medium hover:bg-slate-100"
        >
          Cancel
        </Link>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? pendingLabel : submitLabel}
        </Button>
      </div>
    </form>
  );
}
