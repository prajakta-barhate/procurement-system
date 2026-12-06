import { REQUISITION_STATUS_LABELS, type RequisitionStatus } from '@procurement/shared';
import type { VariantProps } from 'class-variance-authority';
import { Badge } from '@/components/ui/badge';
import type { badgeVariants } from '@/components/ui/variants';

type Tone = NonNullable<VariantProps<typeof badgeVariants>['tone']>;

const TONES: Record<RequisitionStatus, Tone> = {
  DRAFT: 'slate',
  SUBMITTED: 'blue',
  MANAGER_APPROVED: 'amber',
  APPROVED: 'green',
  REJECTED: 'red',
  PO_CREATED: 'green',
  CANCELLED: 'slate',
};

/** Requisition status pill, for lists, details, approvals and the dashboard. */
export function RequisitionStatusBadge({ status }: { status: RequisitionStatus }) {
  return <Badge tone={TONES[status]}>{REQUISITION_STATUS_LABELS[status]}</Badge>;
}
