import type { RequisitionDetail } from '@procurement/shared';

type NextApprovers = NonNullable<RequisitionDetail['nextApprovers']>;

const STEP_LABELS: Record<NextApprovers['step'], string> = {
  MANAGER: 'manager approval',
  FINANCE: 'finance approval',
};

/** "Kavita Rao or Sameer Kulkarni"; an admin when nobody holds the role. */
export function approverNames({ users }: NextApprovers): string {
  const names = users.map((user) => user.name);
  if (names.length === 0) return 'an admin';
  if (names.length === 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} or ${names.at(-1) ?? ''}`;
}

/** "manager approval" or "finance approval". */
export function approvalStepLabel({ step }: NextApprovers): string {
  return STEP_LABELS[step];
}

/**
 * The notice after an approve or reject decision: the requisition, the decision's APR number
 * and where the requisition goes next.
 */
export function decisionNotice(
  decision: 'APPROVE' | 'REJECT',
  updated: Pick<RequisitionDetail, 'number' | 'requester' | 'history' | 'nextApprovers'>,
): string {
  const number = updated.history.at(-1)?.number;
  const decided = `${updated.number} ${decision === 'REJECT' ? 'rejected' : 'approved'}${number ? ` (${number})` : ''}`;
  if (decision === 'REJECT') return `${decided} and returned to ${updated.requester.name}`;
  const next = updated.nextApprovers;
  return next
    ? `${decided}; it now goes to ${approverNames(next)} for ${approvalStepLabel(next)}`
    : decided;
}
