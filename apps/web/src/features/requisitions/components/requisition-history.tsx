import {
  APPROVAL_ACTION_LABELS,
  ROLE_LABELS,
  type RequisitionDetail,
  type RequisitionStatus,
} from '@procurement/shared';
import { Timeline, type TimelineEntry } from '@/components/timeline';
import { formatDateTime } from '@/lib/format';
import { approvalStepLabel, approverNames } from '../approvers';

const NEXT_STEP: Partial<Record<RequisitionStatus, string>> = {
  APPROVED: 'Ready for a purchase order',
  REJECTED: 'Waiting for the requester to edit and resubmit',
};

/**
 * What comes next: the named approvers when it waits for a decision, the delivery while
 * its purchase order is open.
 */
function nextStep({ status, nextApprovers, purchaseOrder }: RequisitionDetail): string | undefined {
  if (nextApprovers && (status === 'SUBMITTED' || status === 'MANAGER_APPROVED')) {
    return `Waiting for ${approvalStepLabel(nextApprovers)} by ${approverNames(nextApprovers)}`;
  }
  if (
    purchaseOrder &&
    (purchaseOrder.status === 'ISSUED' || purchaseOrder.status === 'PARTIALLY_RECEIVED')
  ) {
    return `Waiting for delivery on ${purchaseOrder.number}`;
  }
  return NEXT_STEP[status];
}

/** Created, then every status change with who, when and why, then what comes next. */
export function RequisitionHistory({ requisition }: { requisition: RequisitionDetail }) {
  const created: TimelineEntry = {
    id: 'created',
    title: 'Created as a draft',
    meta: `${requisition.requester.name} · ${formatDateTime(requisition.createdAt)}`,
  };
  const changes = requisition.history.map((entry): TimelineEntry => ({
    id: entry.id,
    title: APPROVAL_ACTION_LABELS[entry.action],
    meta: [
      entry.number,
      `${entry.actor.name} (${ROLE_LABELS[entry.actor.role]})`,
      formatDateTime(entry.createdAt),
    ]
      .filter(Boolean)
      .join(' · '),
    detail: entry.comment ? `“${entry.comment}”` : undefined,
  }));
  const next = nextStep(requisition);
  const upcoming: TimelineEntry[] = next ? [{ id: 'next', title: next, upcoming: true }] : [];

  return (
    <Timeline
      label={`History of ${requisition.number}`}
      entries={[created, ...changes, ...upcoming]}
    />
  );
}
