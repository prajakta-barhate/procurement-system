import type { ReactNode } from 'react';

interface FormFieldProps {
  id: string;
  label: string;
  error?: string | undefined;
  hint?: string | undefined;
  /** Keeps the label for screen readers only, e.g. inputs in a table row under a column header. */
  labelHidden?: boolean;
  children: ReactNode;
}

/**
 * Label, control, hint and error message. The control should set aria-describedby to
 * `${id}-error` while there is an error, otherwise to `${id}-hint` if there is a hint.
 */
export function FormField({ id, label, error, hint, labelHidden, children }: FormFieldProps) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className={labelHidden ? 'sr-only' : 'block text-sm font-medium'}>
        {label}
      </label>
      {children}
      {hint && !error && (
        <p id={`${id}-hint`} className="text-xs text-slate-500">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
