import type { RequisitionDetail, RequisitionUserAction } from '@procurement/shared';
import { Ban, Pencil, Send } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { DetailItem, DetailList } from '@/components/detail-list';
import { NavigationNotice } from '@/components/notice';
import { PageHeader } from '@/components/page-header';
import { ErrorState, LoadingState } from '@/components/page-states';
import { RecordStatusBadge } from '@/components/record-status-badge';
import { RequisitionStatusBadge } from '@/components/requisition-status-badge';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { formatDate, formatMoney } from '@/lib/format';
import { useCancelRequisition, useRequisition, useSubmitRequisition } from '../api';
import { RequisitionLines } from '../components/requisition-lines';

const BACK = { to: '/requisitions', label: 'All requisitions' };

type WorkflowAction = Exclude<RequisitionUserAction, 'EDIT'>;

const ACTIONS: Record<
  WorkflowAction,
  {
    verb: string;
    button: string;
    description: string;
    confirm: string;
    pending: string;
    cancelLabel: string;
    variant: 'default' | 'danger';
    done: string;
  }
> = {
  SUBMIT: {
    verb: 'Submit',
    button: 'Submit for approval',
    description: 'It goes for approval and can no longer be changed.',
    confirm: 'Submit',
    pending: 'Submitting…',
    cancelLabel: 'Not yet',
    variant: 'default',
    done: 'submitted for approval',
  },
  CANCEL: {
    verb: 'Cancel',
    button: 'Cancel requisition',
    description: 'It is closed for good and cannot be submitted later.',
    confirm: 'Cancel requisition',
    pending: 'Cancelling…',
    cancelLabel: 'Keep it',
    variant: 'danger',
    done: 'cancelled',
  },
};

function ActionDialog({
  requisition,
  action,
  onClose,
}: {
  requisition: RequisitionDetail;
  action: WorkflowAction | null;
  onClose: () => void;
}) {
  const submit = useSubmitRequisition();
  const cancel = useCancelRequisition();
  const navigate = useNavigate();
  const mutation = action === 'CANCEL' ? cancel : submit;
  const copy = ACTIONS[action ?? 'SUBMIT'];

  return (
    <ConfirmDialog
      open={action !== null}
      onOpenChange={(open) => {
        if (!open) {
          onClose();
          mutation.reset();
        }
      }}
      title={`${copy.verb} ${requisition.number}?`}
      description={copy.description}
      confirmLabel={copy.confirm}
      confirmVariant={copy.variant}
      cancelLabel={copy.cancelLabel}
      pendingLabel={copy.pending}
      isPending={mutation.isPending}
      error={mutation.error?.message}
      onConfirm={() => {
        mutation.mutate(requisition.id, {
          onSuccess: (updated) => {
            onClose();
            void navigate(`/requisitions/${updated.id}`, {
              replace: true,
              state: { notice: `${updated.number} ${copy.done}` },
            });
          },
        });
      }}
    />
  );
}

function RequisitionDetails({ requisition }: { requisition: RequisitionDetail }) {
  const [action, setAction] = useState<WorkflowAction | null>(null);
  const allowed = new Set(requisition.allowedActions);
  // The API refuses to submit an empty requisition, so the button is not offered.
  const canSubmit = allowed.has('SUBMIT') && requisition.lines.length > 0;
  const vendor = requisition.preferredVendor;

  return (
    <div className="space-y-6">
      <PageHeader
        back={BACK}
        title={requisition.number}
        description={
          <span className="flex items-center gap-2">
            <RequisitionStatusBadge status={requisition.status} />
            Raised by {requisition.requester.name}, {requisition.department.name}
          </span>
        }
        actions={
          <>
            {allowed.has('EDIT') && (
              <ButtonLink to={`/requisitions/${requisition.id}/edit`} variant="outline">
                <Pencil aria-hidden className="size-4" />
                Edit
              </ButtonLink>
            )}
            {allowed.has('CANCEL') && (
              <Button
                variant="danger-outline"
                onClick={() => {
                  setAction('CANCEL');
                }}
              >
                <Ban aria-hidden className="size-4" />
                {ACTIONS.CANCEL.button}
              </Button>
            )}
            {canSubmit && (
              <Button
                onClick={() => {
                  setAction('SUBMIT');
                }}
              >
                <Send aria-hidden className="size-4" />
                {ACTIONS.SUBMIT.button}
              </Button>
            )}
          </>
        }
      />

      <DetailList>
        <DetailItem label="Required by">{formatDate(requisition.requiredBy)}</DetailItem>
        <DetailItem label="Estimated total">{formatMoney(requisition.totalAmount)}</DetailItem>
        <DetailItem label="Preferred vendor">
          {vendor ? (
            <span className="flex flex-wrap items-center gap-2">
              {vendor.name} ({vendor.code})
              {vendor.status !== 'ACTIVE' && <RecordStatusBadge status={vendor.status} />}
            </span>
          ) : (
            'No preference'
          )}
        </DetailItem>
        <DetailItem label="Raised">{formatDate(requisition.createdAt)}</DetailItem>
        {requisition.submittedAt && (
          <DetailItem label="Submitted">{formatDate(requisition.submittedAt)}</DetailItem>
        )}
        <DetailItem label="Justification">
          <span className="whitespace-pre-line">{requisition.justification}</span>
        </DetailItem>
      </DetailList>

      <section aria-labelledby="lines-heading" className="space-y-3">
        <h2 id="lines-heading" className="font-medium">
          Items
        </h2>
        <RequisitionLines
          requisition={requisition}
          emptyDescription={
            allowed.has('EDIT')
              ? 'Edit the draft to add the items you need before submitting it.'
              : 'This requisition has no items.'
          }
        />
      </section>

      <ActionDialog
        requisition={requisition}
        action={action}
        onClose={() => {
          setAction(null);
        }}
      />
    </div>
  );
}

export function RequisitionDetailPage() {
  const { id = '' } = useParams();
  const requisition = useRequisition(id);

  return (
    <div className="max-w-4xl space-y-4">
      <NavigationNotice />
      {!requisition.data && <PageHeader back={BACK} title="Requisition" />}
      {requisition.isPending && <LoadingState label="Loading requisition…" />}
      {requisition.isError && (
        <ErrorState
          title="Could not load this requisition"
          error={requisition.error}
          onRetry={() => void requisition.refetch()}
        />
      )}
      {requisition.data && <RequisitionDetails requisition={requisition.data} />}
    </div>
  );
}
