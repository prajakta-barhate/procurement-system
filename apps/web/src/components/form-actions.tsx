import { UnsavedChangesDialog } from '@/components/unsaved-changes-dialog';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import type { UnsavedChangesGuard } from '@/hooks/use-unsaved-changes-guard';
import { useReturnState } from '@/lib/navigation-origin';

interface FormActionsProps {
  /** Where Cancel goes. Leaving with unsaved changes asks first. */
  cancelTo: string;
  submitLabel: string;
  pendingLabel: string;
  isSubmitting: boolean;
  guard: UnsavedChangesGuard;
}

/** Cancel and submit buttons for a record form, plus its unsaved-changes dialog. */
export function FormActions({
  cancelTo,
  submitLabel,
  pendingLabel,
  isSubmitting,
  guard,
}: FormActionsProps) {
  const cancelState = useReturnState(cancelTo);
  return (
    <div className="flex justify-end gap-2">
      <ButtonLink to={cancelTo} state={cancelState} variant="ghost">
        Cancel
      </ButtonLink>
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? pendingLabel : submitLabel}
      </Button>
      <UnsavedChangesDialog blocker={guard.blocker} />
    </div>
  );
}
