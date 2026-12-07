import {
  APPROVAL_ACTION_LABELS,
  OPEN_PURCHASE_ORDER_STATUSES,
  ROLE_LABELS,
  type RequisitionDetail,
  type RequisitionStatus,
} from '@procurement/shared';
import { Timeline, type TimelineEntry } from '@/components/timeline';
import { formatDateTime } from '@/lib/format';
import { approvalStepLabel, approverNames } from '../approvers';

const NEXT_STEP: Partial<Record<RequisitionStatus, string>> = {
  APPROVED: 'Ready for a purchase order',
};

/**
 * What comes next: the named approvers when it waits for a decision, the delivery while
 * its purchase order is open.
 */
function nextStep({
  status,
  nextApprovers,
  purchaseOrders,
  requester,
}: RequisitionDetail): string | undefined {
  if (status === 'REJECTED') return `Waiting for ${requester.name} to edit and resubmit`;
  if (nextApprovers && (status === 'SUBMITTED' || status === 'MANAGER_APPROVED')) {
    return `Waiting for ${approvalStepLabel(nextApprovers)} by ${approverNames(nextApprovers)}`;
  }
  const openOrder = purchaseOrders.find((order) =>
    OPEN_PURCHASE_ORDER_STATUSES.includes(order.status),
  );
  if (openOrder) return `Waiting for delivery on ${openOrder.number}`;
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
