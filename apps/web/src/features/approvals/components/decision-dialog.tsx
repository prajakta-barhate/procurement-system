import {
  type RequisitionDetail,
  type RequisitionSummary,
  approveInputSchema,
  rejectInputSchema,
} from '@procurement/shared';
import { useState } from 'react';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { FormField } from '@/components/ui/form-field';
import { Textarea } from '@/components/ui/input';
import { useApproveRequisition, useRejectRequisition } from '@/features/requisitions/api';

export type Decision = 'APPROVE' | 'REJECT';

type Target = Pick<RequisitionSummary, 'id' | 'number' | 'status' | 'needsFinanceApproval'> & {
  requester: { name: string };
};

function describe(decision: Decision, requisition: Target): string {
  if (decision === 'REJECT') {
    return `It goes back to ${requisition.requester.name}, who can edit and resubmit it. Your reason is shown to them.`;
  }
  if (requisition.status === 'SUBMITTED' && requisition.needsFinanceApproval) {
    return 'Its total is above the finance limit, so it goes to finance for the second approval.';
  }
  return 'It is approved and can be turned into a purchase order.';
}

interface DecisionDialogProps {
  requisition: Target;
  /** The decision being confirmed; null keeps the dialog closed. */
  decision: Decision | null;
  onClose: () => void;
  onDecided: (updated: RequisitionDetail, decision: Decision) => void;
}

/**
 * Approve (optional comment) or reject (reason required) a requisition. Used on the
 * requisition page and in the approval inbox; the server re-checks every rule.
 */
export function DecisionDialog({ requisition, decision, onClose, onDecided }: DecisionDialogProps) {
  const approve = useApproveRequisition();
  const reject = useRejectRequisition();
  const mutation = decision === 'REJECT' ? reject : approve;
  const [comment, setComment] = useState('');
  const [commentError, setCommentError] = useState<string>();
  const isReject = decision === 'REJECT';

  const close = () => {
    onClose();
    setComment('');
    setCommentError(undefined);
    approve.reset();
    reject.reset();
  };

  const confirm = () => {
    if (!decision) return;
    const parsed = (isReject ? rejectInputSchema : approveInputSchema).safeParse({ comment });
    if (!parsed.success) {
      setCommentError(parsed.error.issues[0]?.message);
      return;
    }
    mutation.mutate(
      { id: requisition.id, body: parsed.data },
      {
        onSuccess: (updated) => {
          close();
          onDecided(updated, decision);
        },
      },
    );
  };

  return (
    <ConfirmDialog
      open={decision !== null}
      onOpenChange={(open) => {
        if (!open) close();
      }}
      title={`${isReject ? 'Reject' : 'Approve'} ${requisition.number}?`}
      description={decision ? describe(decision, requisition) : ''}
      confirmLabel={isReject ? 'Reject' : 'Approve'}
      confirmVariant={isReject ? 'danger' : 'default'}
      pendingLabel={isReject ? 'Rejecting…' : 'Approving…'}
      isPending={mutation.isPending}
      error={mutation.error?.message}
      onConfirm={confirm}
    >
      <FormField
        id="decision-comment"
        label={isReject ? 'Reason for rejecting' : 'Comment (optional)'}
        error={commentError}
      >
        <Textarea
          id="decision-comment"
          rows={3}
          value={comment}
          aria-invalid={commentError !== undefined}
          aria-describedby={commentError ? 'decision-comment-error' : undefined}
          onChange={(event) => {
            setComment(event.target.value);
            setCommentError(undefined);
          }}
        />
      </FormField>
    </ConfirmDialog>
  );
}
