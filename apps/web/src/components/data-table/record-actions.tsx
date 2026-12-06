import { Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';

interface RecordActionsProps {
  name: string;
  /** Omit when the user may not edit. */
  editTo?: string | undefined;
  /** Omit when the user may not delete. */
  onDelete?: (() => void) | undefined;
}

/** Edit and delete icon buttons for a table row, labelled with the record's name. */
export function RecordActions({ name, editTo, onDelete }: RecordActionsProps) {
  return (
    <div className="flex justify-end gap-1">
      {editTo && (
        <ButtonLink to={editTo} aria-label={`Edit ${name}`} variant="ghost" size="icon">
          <Pencil aria-hidden className="size-4" />
        </ButtonLink>
      )}
      {onDelete && (
        <Button aria-label={`Delete ${name}`} variant="danger-ghost" size="icon" onClick={onDelete}>
          <Trash2 aria-hidden className="size-4" />
        </Button>
      )}
    </div>
  );
}
