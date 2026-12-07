import type { RequisitionDetail } from '@procurement/shared';
import { Ban, Check, Pencil, Send, ShoppingCart, X } from 'lucide-react';
import { useState } from 'react';
import { useParams } from 'react-router';
import { DetailItem, DetailList } from '@/components/detail-list';
import { NavigationNotice } from '@/components/notice';
import { PageHeader } from '@/components/page-header';
import { ErrorState, LoadingState } from '@/components/page-states';
import { OriginLink } from '@/components/origin-link';
import { PurchaseOrderStatusBadge } from '@/components/purchase-order-status-badge';
import { RecordStatusBadge } from '@/components/record-status-badge';
import { RequisitionStatusBadge } from '@/components/requisition-status-badge';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useShowNotice } from '@/hooks/use-show-notice';
import { type Decision, DecisionDialog } from '@/features/approvals/components/decision-dialog';
import { formatDate, formatMoney } from '@/lib/format';
import { useBackLink, useLinkHereState } from '@/lib/navigation-origin';
import { useCancelRequisition, useRequisition, useSubmitRequisition } from '../api';
import { approvalStepLabel, approverNames, decisionNotice } from '../approvers';
import { RequisitionHistory } from '../components/requisition-history';
import { RequisitionLines } from '../components/requisition-lines';

const ALL_REQUISITIONS = { to: '/requisitions', label: 'All requisitions' };

type OwnerAction = 'SUBMIT' | 'CANCEL';

interface OwnerActionCopy {
  verb: string;
  button: string;
  description: string;
  confirm: string;
  pending: string;
  cancelLabel: string;
  variant: 'default' | 'danger';
  done: string;
}

/** Wording for the owner's actions; submitting again after a rejection is a resubmit. */
function ownerActionCopy(
  action: OwnerAction,
  { status, nextApprovers }: RequisitionDetail,
): OwnerActionCopy {
  const resubmit = status === 'REJECTED';
  if (action === 'CANCEL') {
    return {
      verb: 'Cancel',
      button: 'Cancel requisition',
      description: 'It is closed for good and cannot be submitted later.',
      confirm: 'Cancel requisition',
      pending: 'Cancelling…',
      cancelLabel: 'Keep it',
      variant: 'danger',
      done: 'cancelled',
    };
  }
  return {
    verb: resubmit ? 'Resubmit' : 'Submit',
    button: resubmit ? 'Resubmit for approval' : 'Submit for approval',
    description: nextApprovers
      ? `It goes to ${approverNames(nextApprovers)} for ${approvalStepLabel(nextApprovers)} and can no longer be changed.`
      : 'It goes for approval and can no longer be changed.',
    confirm: resubmit ? 'Resubmit' : 'Submit',
    pending: 'Submitting…',
    cancelLabel: 'Not yet',
    variant: 'default',
    done: resubmit ? 'resubmitted for approval' : 'submitted for approval',
  };
}

function useShowUpdated() {
  const showNotice = useShowNotice();
  return (updated: RequisitionDetail, what: string) => {
    showNotice(`${updated.number} ${what}`);
  };
}

function OwnerActionDialog({
  requisition,
  action,
  onClose,
}: {
  requisition: RequisitionDetail;
  action: OwnerAction | null;
  onClose: () => void;
}) {
  const submit = useSubmitRequisition();
  const cancel = useCancelRequisition();
  const showUpdated = useShowUpdated();
  const mutation = action === 'CANCEL' ? cancel : submit;
  const copy = ownerActionCopy(action ?? 'SUBMIT', requisition);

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
        mutation.mutate(
          { id: requisition.id },
          {
            onSuccess: (updated) => {
              onClose();
              showUpdated(updated, copy.done);
            },
          },
        );
      }}
    />
  );
}

/** Who decides now: the current user when they may, else the named approvers. */
function DecisionHint({ requisition }: { requisition: RequisitionDetail }) {
  const { status, nextApprovers, allowedActions } = requisition;
  if (!nextApprovers || (status !== 'SUBMITTED' && status !== 'MANAGER_APPROVED')) return null;
  const step = approvalStepLabel(nextApprovers);
  if (allowedActions.includes('APPROVE')) {
    return (
      <Alert tone="info" padding="roomy">
        Waiting for your decision ({step}): approve or reject it above.
      </Alert>
    );
  }
  return (
    <Alert tone="info" padding="roomy">
      Waiting for {step} by {approverNames(nextApprovers)}.
    </Alert>
  );
}

/** Why it was rejected, from the latest rejection in the history. */
function RejectionNotice({ requisition }: { requisition: RequisitionDetail }) {
  const rejection = requisition.history.findLast((entry) => entry.action === 'REJECT');
  if (requisition.status !== 'REJECTED' || !rejection) return null;
  const canFix = requisition.allowedActions.includes('EDIT');
  return (
    <Alert padding="roomy">
      Rejected by {rejection.actor.name}
      {rejection.comment ? `: “${rejection.comment}”.` : '.'}
      {canFix
        ? ' Edit it and resubmit it for approval.'
        : ` Only ${requisition.requester.name}, who raised it, can edit and resubmit it.`}
    </Alert>
  );
}

function RequisitionDetails({ requisition }: { requisition: RequisitionDetail }) {
  const [ownerAction, setOwnerAction] = useState<OwnerAction | null>(null);
  const [decision, setDecision] = useState<Decision | null>(null);
  const showNotice = useShowNotice();
  const back = useBackLink(ALL_REQUISITIONS);
  const hereState = useLinkHereState(`Back to ${requisition.number}`);
  const allowed = new Set(requisition.allowedActions);
  // The API refuses to submit an empty requisition, so the button is not offered.
  const canSubmit = allowed.has('SUBMIT') && requisition.lines.length > 0;
  const submitCopy = ownerActionCopy('SUBMIT', requisition);
  const vendor = requisition.preferredVendor;

  return (
    <div className="space-y-6">
      <PageHeader
        back={back}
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
              <ButtonLink
                to={`/requisitions/${requisition.id}/edit`}
                state={hereState}
                variant="outline"
              >
                <Pencil aria-hidden className="size-4" />
                Edit
              </ButtonLink>
            )}
            {allowed.has('CANCEL') && (
              <Button
                variant="danger-outline"
                onClick={() => {
                  setOwnerAction('CANCEL');
                }}
              >
                <Ban aria-hidden className="size-4" />
                Cancel requisition
              </Button>
            )}
            {canSubmit && (
              <Button
                onClick={() => {
                  setOwnerAction('SUBMIT');
                }}
              >
                <Send aria-hidden className="size-4" />
                {submitCopy.button}
              </Button>
            )}
            {allowed.has('REJECT') && (
              <Button
                variant="danger-outline"
                onClick={() => {
                  setDecision('REJECT');
                }}
              >
                <X aria-hidden className="size-4" />
                Reject
              </Button>
            )}
            {allowed.has('APPROVE') && (
              <Button
                onClick={() => {
                  setDecision('APPROVE');
                }}
              >
                <Check aria-hidden className="size-4" />
                Approve
              </Button>
            )}
            {allowed.has('CREATE_PO') && (
              <ButtonLink
                to={`/purchase-orders/new?requisitionId=${requisition.id}`}
                state={hereState}
              >
                <ShoppingCart aria-hidden className="size-4" />
                Create purchase order
              </ButtonLink>
            )}
          </>
        }
      />

      <RejectionNotice requisition={requisition} />
      <DecisionHint requisition={requisition} />

      <DetailList>
        <DetailItem label="Required by">{formatDate(requisition.requiredBy)}</DetailItem>
        <DetailItem label="Estimated total">{formatMoney(requisition.totalAmount)}</DetailItem>
        <DetailItem label="Approval">
          {requisition.needsFinanceApproval
            ? 'Manager, then finance (above the finance limit)'
            : 'Manager'}
        </DetailItem>
        {requisition.nextApprovers && (
          <DetailItem
            label={
              ['DRAFT', 'REJECTED'].includes(requisition.status)
                ? 'Goes to, once submitted'
                : 'Waiting for'
            }
          >
            {approverNames(requisition.nextApprovers)} (
            {approvalStepLabel(requisition.nextApprovers)})
          </DetailItem>
        )}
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
        {requisition.approvedAt && (
          <DetailItem label="Approved">{formatDate(requisition.approvedAt)}</DetailItem>
        )}
        {requisition.purchaseOrders.length > 0 && (
          <DetailItem
            label={requisition.purchaseOrders.length > 1 ? 'Purchase orders' : 'Purchase order'}
          >
            <span className="flex flex-col gap-1">
              {requisition.purchaseOrders.map((order) => (
                <span key={order.id} className="flex flex-wrap items-center gap-2">
                  <OriginLink
                    to={`/purchase-orders/${order.id}`}
                    backLabel={`Back to ${requisition.number}`}
                  >
                    {order.number}
                  </OriginLink>
                  <PurchaseOrderStatusBadge status={order.status} />
                </span>
              ))}
            </span>
          </DetailItem>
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

      <section aria-labelledby="history-heading" className="space-y-3">
        <h2 id="history-heading" className="font-medium">
          History
        </h2>
        <RequisitionHistory requisition={requisition} />
      </section>

      <OwnerActionDialog
        requisition={requisition}
        action={ownerAction}
        onClose={() => {
          setOwnerAction(null);
        }}
      />
      <DecisionDialog
        requisition={requisition}
        decision={decision}
        onClose={() => {
          setDecision(null);
        }}
        onDecided={(updated, decided) => {
          showNotice(decisionNotice(decided, updated));
        }}
      />
    </div>
  );
}

export function RequisitionDetailPage() {
  const { id = '' } = useParams();
  const requisition = useRequisition(id);
  const back = useBackLink(ALL_REQUISITIONS);

  return (
    <div className="max-w-4xl space-y-4">
      <NavigationNotice />
      {!requisition.data && <PageHeader back={back} title="Requisition" />}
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
