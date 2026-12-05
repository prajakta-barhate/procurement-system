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
import { UnsavedChangesDialog } from '@/components/unsaved-changes-dialog';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import { Alert } from '@/components/ui/alert';
import { FormField } from '@/components/ui/form-field';
import { Input, NativeSelect, Textarea } from '@/components/ui/input';
import { useUnsavedChangesGuard } from '@/hooks/use-unsaved-changes-guard';
import { ApiError } from '@/lib/api-client';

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

const HINTS: Partial<Record<FieldPath<VendorInputDraft>, string>> = {
  code: 'e.g. VEN-016. Letters, digits and hyphens.',
  gstin: '15 characters, e.g. 27AAPFU0939F1ZV',
  status: 'Inactive vendors cannot be used on new requisitions or orders.',
};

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
  const { errors, isSubmitting, isDirty } = form.formState;
  const guard = useUnsavedChangesGuard(isDirty);

  const submit = form.handleSubmit(async (values) => {
    try {
      await guard.allowLeavingDuring(() => onSubmit(values));
    } catch (error) {
      const fieldErrors = error instanceof ApiError ? error.fieldErrors : {};
      let shownOnField = false;
      for (const [field, message] of Object.entries(fieldErrors)) {
        if (!isFormField(field)) continue;
        form.setError(field, { message }, { shouldFocus: true });
        shownOnField = true;
      }
      if (!shownOnField) {
        form.setError('root.server', {
          message: error instanceof Error ? error.message : 'Could not save the vendor',
        });
      }
    }
  });

  const invalid = (name: FieldPath<VendorInputDraft>) => Boolean(errors[name]);
  const describedBy = (name: FieldPath<VendorInputDraft>) => {
    if (invalid(name)) return `${name}-error`;
    return HINTS[name] ? `${name}-hint` : undefined;
  };

  return (
    <form noValidate onSubmit={(event) => void submit(event)} className="space-y-6">
      {errors.root?.server && <Alert>{errors.root.server.message}</Alert>}

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="code" label="Vendor code" error={errors.code?.message} hint={HINTS.code}>
          <Input
            id="code"
            className="uppercase"
            aria-invalid={invalid('code')}
            aria-describedby={describedBy('code')}
            {...form.register('code')}
          />
        </FormField>
        <FormField id="gstin" label="GSTIN" error={errors.gstin?.message} hint={HINTS.gstin}>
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
            aria-describedby={describedBy('paymentTerms')}
            {...form.register('paymentTerms')}
          >
            {PAYMENT_TERMS.map((terms) => (
              <option key={terms} value={terms}>
                {PAYMENT_TERMS_LABELS[terms]}
              </option>
            ))}
          </NativeSelect>
        </FormField>
        <FormField id="status" label="Status" error={errors.status?.message} hint={HINTS.status}>
          <NativeSelect
            id="status"
            aria-invalid={invalid('status')}
            aria-describedby={describedBy('status')}
            {...form.register('status')}
          >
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
        <ButtonLink to={cancelTo} variant="ghost">
          Cancel
        </ButtonLink>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? pendingLabel : submitLabel}
        </Button>
      </div>

      <UnsavedChangesDialog blocker={guard.blocker} />
    </form>
  );
}
