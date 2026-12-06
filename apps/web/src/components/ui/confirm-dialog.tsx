import { AlertDialog } from 'radix-ui';
import type { ReactNode } from 'react';
import { Alert } from './alert';
import { Button } from './button';

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  /** Red for destructive actions (the default); brand blue for e.g. Approve or Submit. */
  confirmVariant?: 'danger' | 'default';
  /** Label of the button that closes the dialog without doing anything. */
  cancelLabel?: string;
  /** Set both when the confirm action is async, to disable the button while it runs. */
  pendingLabel?: string;
  isPending?: boolean;
  error?: string | undefined;
  onConfirm: () => void;
  /** Extra content under the description, e.g. a comment field. */
  children?: ReactNode;
}

/** Accessible confirmation (focus trapped, Esc closes) for deletes, discards, approvals… */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  confirmVariant = 'danger',
  cancelLabel = 'Cancel',
  pendingLabel,
  isPending = false,
  error,
  onConfirm,
  children,
}: ConfirmDialogProps) {
  return (
    <AlertDialog.Root open={open} onOpenChange={onOpenChange}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 bg-slate-900/40" />
        <AlertDialog.Content className="fixed top-1/2 left-1/2 w-[min(28rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 space-y-4 rounded-lg bg-white p-6 shadow-lg">
          <AlertDialog.Title className="text-lg font-semibold">{title}</AlertDialog.Title>
          <AlertDialog.Description className="text-sm text-slate-600">
            {description}
          </AlertDialog.Description>
          {children}
          {error && <Alert>{error}</Alert>}
          <div className="flex justify-end gap-2">
            <AlertDialog.Cancel asChild>
              <Button variant="outline">{cancelLabel}</Button>
            </AlertDialog.Cancel>
            <Button variant={confirmVariant} disabled={isPending} onClick={onConfirm}>
              {isPending && pendingLabel ? pendingLabel : confirmLabel}
            </Button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
