import {
  APPROVAL_ACTION_LABELS,
  ROLE_LABELS,
  type RequisitionDetail,
  type RequisitionStatus,
} from '@procurement/shared';
import { Timeline, type TimelineEntry } from '@/components/timeline';
import { formatDateTime } from '@/lib/format';

const NEXT_STEP: Partial<Record<RequisitionStatus, string>> = {
  SUBMITTED: 'Waiting for manager approval',
  MANAGER_APPROVED: 'Waiting for finance approval',
  APPROVED: 'Ready for a purchase order',
  REJECTED: 'Waiting for the requester to edit and resubmit',
};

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
    meta: `${entry.actor.name} (${ROLE_LABELS[entry.actor.role]}) · ${formatDateTime(entry.createdAt)}`,
    detail: entry.comment ? `“${entry.comment}”` : undefined,
  }));
  const next = NEXT_STEP[requisition.status];
  const upcoming: TimelineEntry[] = next ? [{ id: 'next', title: next, upcoming: true }] : [];

  return (
    <Timeline
      label={`History of ${requisition.number}`}
      entries={[created, ...changes, ...upcoming]}
    />
  );
}
