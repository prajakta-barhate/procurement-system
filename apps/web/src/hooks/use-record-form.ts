import { zodResolver } from '@hookform/resolvers/zod';
import {
  type DefaultValues,
  type FieldPath,
  type FieldValues,
  type UseFormReturn,
  useForm,
  useWatch,
} from 'react-hook-form';
import type { z } from 'zod';
import { ApiError } from '@/lib/api-client';
import { type UnsavedChangesGuard, useUnsavedChangesGuard } from './use-unsaved-changes-guard';

type Hints<TDraft extends FieldValues> = Partial<Record<FieldPath<TDraft>, string>>;

interface RecordFormOptions<TDraft extends FieldValues, TOutput> {
  /** The shared schema the API validates with. */
  schema: z.ZodType<TOutput, TDraft>;
  /** Every field's starting value; also tells which server field errors belong to the form. */
  defaultValues: TDraft;
  /**
   * Field hints, shown under the field and linked for screen readers. Pass a function
   * when a hint depends on what is typed (e.g. the quantity rule of the chosen unit).
   */
  hints?: Hints<TDraft> | ((values: TDraft) => Hints<TDraft>);
  onSubmit: (values: TOutput) => Promise<unknown>;
  /** Shown when saving fails without a field-specific error. */
  fallbackError: string;
}

export interface RecordForm<TDraft extends FieldValues, TOutput> {
  form: UseFormReturn<TDraft, unknown, TOutput>;
  submit: (event?: React.BaseSyntheticEvent) => Promise<void>;
  guard: UnsavedChangesGuard;
  /** id, aria-invalid and aria-describedby for a field's control. */
  fieldProps: (name: FieldPath<TDraft>) => {
    id: string;
    'aria-invalid': boolean;
    'aria-describedby': string | undefined;
  };
  errorOf: (name: FieldPath<TDraft>) => string | undefined;
  hintOf: (name: FieldPath<TDraft>) => string | undefined;
  serverError: string | undefined;
}

/**
 * Everything a create/edit form needs: shared-schema validation, server field errors on
 * their fields, accessible error and hint wiring, and the unsaved-changes guard
 * (saving and then navigating never asks).
 */
export function useRecordForm<TDraft extends FieldValues, TOutput>({
  schema,
  defaultValues,
  hints = {},
  onSubmit,
  fallbackError,
}: RecordFormOptions<TDraft, TOutput>): RecordForm<TDraft, TOutput> {
  const form = useForm<TDraft, unknown, TOutput>({
    resolver: zodResolver(schema),
    defaultValues: defaultValues as DefaultValues<TDraft>,
  });
  const { isDirty } = form.formState;
  const guard = useUnsavedChangesGuard(isDirty);

  // Server errors name fields by path, e.g. "lines.0.quantity"; keep those the form has.
  const isFormField = (name: string): name is FieldPath<TDraft> =>
    form.getValues(name as FieldPath<TDraft>) !== undefined;

  const showServerError = (error: unknown) => {
    const fieldErrors = error instanceof ApiError ? error.fieldErrors : {};
    let shownOnField = false;
    for (const [field, message] of Object.entries(fieldErrors)) {
      if (!isFormField(field)) continue;
      form.setError(field, { message }, { shouldFocus: true });
      shownOnField = true;
    }
    if (!shownOnField) {
      form.setError('root.server', {
        message: error instanceof Error ? error.message : fallbackError,
      });
    }
  };

  const submit = form.handleSubmit(async (values) => {
    try {
      await guard.allowLeavingDuring(() => onSubmit(values));
    } catch (error) {
      showServerError(error);
    }
  });

  const errorOf = (name: FieldPath<TDraft>) =>
    form.getFieldState(name, form.formState).error?.message;
  // Only forms whose hints depend on the values re-render on every keystroke.
  const hintsFollowValues = typeof hints === 'function';
  // Every field has a default value, so the watched values are complete.
  const values = useWatch({ control: form.control, disabled: !hintsFollowValues }) as TDraft;
  const currentHints = typeof hints === 'function' ? hints(values) : hints;
  const hintOf = (name: FieldPath<TDraft>) => currentHints[name];

  const fieldProps = (name: FieldPath<TDraft>) => {
    const hasError = errorOf(name) !== undefined;
    let describedBy: string | undefined;
    if (hasError) describedBy = `${name}-error`;
    else if (hintOf(name)) describedBy = `${name}-hint`;
    return { id: name, 'aria-invalid': hasError, 'aria-describedby': describedBy };
  };

  return {
    form,
    submit,
    guard,
    fieldProps,
    errorOf,
    hintOf,
    serverError: form.formState.errors.root?.['server']?.message,
  };
}
