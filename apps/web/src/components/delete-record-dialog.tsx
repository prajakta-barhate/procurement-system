import type { UseMutationResult } from '@tanstack/react-query';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';

interface NamedRecord {
  id: string;
  name: string;
}

interface DeleteRecordDialogProps<T extends NamedRecord> {
  /** The record to delete; null keeps the dialog closed. */
  record: T | null;
  /** e.g. "vendor", used in the button label. */
  noun: string;
  /** What happens after deleting, e.g. "It disappears from lists…". */
  description: string;
  deletion: UseMutationResult<void, Error, T>;
  onClose: () => void;
  onDeleted: (record: T) => void;
}

/** Confirms deleting a record, shows the server error if it fails. */
export function DeleteRecordDialog<T extends NamedRecord>({
  record,
  noun,
  description,
  deletion,
  onClose,
  onDeleted,
}: DeleteRecordDialogProps<T>) {
  return (
    <ConfirmDialog
      open={record !== null}
      onOpenChange={(open) => {
        if (!open) {
          onClose();
          deletion.reset();
        }
      }}
      title={`Delete ${record?.name ?? noun}?`}
      description={description}
      confirmLabel={`Delete ${noun}`}
      pendingLabel="Deleting…"
      isPending={deletion.isPending}
      error={deletion.error?.message}
      onConfirm={() => {
        if (!record) return;
        deletion.mutate(record, {
          onSuccess: () => {
            onDeleted(record);
          },
        });
      }}
    />
  );
}
