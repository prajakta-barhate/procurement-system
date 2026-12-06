import { PURCHASE_ORDER_STATUS_LABELS, type PurchaseOrderStatus } from '@procurement/shared';
import type { VariantProps } from 'class-variance-authority';
import { Badge } from '@/components/ui/badge';
import type { badgeVariants } from '@/components/ui/variants';

type Tone = NonNullable<VariantProps<typeof badgeVariants>['tone']>;

const TONES: Record<PurchaseOrderStatus, Tone> = {
  ISSUED: 'blue',
  PARTIALLY_RECEIVED: 'amber',
  RECEIVED: 'green',
  CANCELLED: 'slate',
};

/** Purchase order status pill, for lists, details, requisitions and the dashboard. */
export function PurchaseOrderStatusBadge({ status }: { status: PurchaseOrderStatus }) {
  return <Badge tone={TONES[status]}>{PURCHASE_ORDER_STATUS_LABELS[status]}</Badge>;
}
