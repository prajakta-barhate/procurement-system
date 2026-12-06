import {
  PAYMENT_TERMS_LABELS,
  PURCHASE_ORDER_ROLES,
  type PurchaseOrderDetail,
} from '@procurement/shared';
import { Ban, PackageCheck, Printer } from 'lucide-react';
import { useState } from 'react';
import { useParams } from 'react-router';
import { ViewOnlyHint } from '@/components/access';
import { DetailItem, DetailList } from '@/components/detail-list';
import { NavigationNotice } from '@/components/notice';
import { OriginLink } from '@/components/origin-link';
import { PageHeader } from '@/components/page-header';
import { ErrorState, LoadingState } from '@/components/page-states';
import { PurchaseOrderStatusBadge } from '@/components/purchase-order-status-badge';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import { Card } from '@/components/ui/card';
import { useShowNotice } from '@/hooks/use-show-notice';
import { formatDate, formatDateTime } from '@/lib/format';
import { useBackLink } from '@/lib/navigation-origin';
import { usePurchaseOrder } from '../api';
import { CancelOrderDialog } from '../components/cancel-order-dialog';
import { PurchaseOrderLines } from '../components/purchase-order-lines';
import { ReceiveDialog } from '../components/receive-dialog';

const ALL_ORDERS = { to: '/purchase-orders', label: 'All purchase orders' };

type OrderDialog = 'RECEIVE' | 'CANCEL' | null;

function receiptNotice(updated: PurchaseOrderDetail): string {
  return updated.status === 'RECEIVED'
    ? `${updated.number} fully received`
    : `Receipt recorded for ${updated.number}; ${String(updated.receivedPercent)}% of its value is in`;
}

function OrderDetails({ order }: { order: PurchaseOrderDetail }) {
  const [dialog, setDialog] = useState<OrderDialog>(null);
  const showNotice = useShowNotice();
  const back = useBackLink(ALL_ORDERS);
  const allowed = new Set(order.allowedActions);
  const here = `Back to ${order.number}`;

  return (
    <div className="space-y-6">
      <PageHeader
        back={back}
        title={order.number}
        description={
          <span className="flex items-center gap-2">
            <PurchaseOrderStatusBadge status={order.status} />
            To {order.vendor.name}, for {order.department.name}
          </span>
        }
        actions={
          <>
            <ButtonLink to={`/purchase-orders/${order.id}/print`} variant="outline">
              <Printer aria-hidden className="size-4" />
              Print
            </ButtonLink>
            {allowed.has('CANCEL') && (
              <Button
                variant="danger-outline"
                onClick={() => {
                  setDialog('CANCEL');
                }}
              >
                <Ban aria-hidden className="size-4" />
                Cancel order
              </Button>
            )}
            {allowed.has('RECEIVE') && (
              <Button
                onClick={() => {
                  setDialog('RECEIVE');
                }}
              >
                <PackageCheck aria-hidden className="size-4" />
                Receive goods
              </Button>
            )}
          </>
        }
      />

      {order.status === 'CANCELLED' && (
        <Alert padding="roomy">
          Cancelled{order.cancelledAt ? ` on ${formatDate(order.cancelledAt)}` : ''}
          {order.cancelReason ? `: “${order.cancelReason}”` : ''}.
        </Alert>
      )}
      {(order.status === 'ISSUED' || order.status === 'PARTIALLY_RECEIVED') &&
        order.allowedActions.length === 0 && (
          <ViewOnlyHint
            action="receive goods or cancel orders"
            allowedRoles={PURCHASE_ORDER_ROLES}
          />
        )}

      <DetailList>
        <DetailItem label="Vendor">
          <OriginLink to={`/vendors/${order.vendor.id}`} backLabel={here}>
            {order.vendor.name}
          </OriginLink>{' '}
          ({order.vendor.code}) · {PAYMENT_TERMS_LABELS[order.vendor.paymentTerms]}
        </DetailItem>
        <DetailItem label="Requisition">
          <OriginLink to={`/requisitions/${order.requisition.id}`} backLabel={here}>
            {order.requisition.number}
          </OriginLink>{' '}
          by {order.requisition.requester.name}
        </DetailItem>
        <DetailItem label="Order date">{formatDate(order.orderDate)}</DetailItem>
        <DetailItem label="Expected delivery">
          {order.expectedDeliveryDate ? formatDate(order.expectedDeliveryDate) : 'Not agreed yet'}
        </DetailItem>
        <DetailItem label="Received">
          {order.status === 'CANCELLED'
            ? '—'
            : `${String(order.receivedPercent)}% of the value${order.receivedAt ? `, complete on ${formatDateTime(order.receivedAt)}` : ''}`}
        </DetailItem>
        <DetailItem label="Raised by">{order.createdBy.name}</DetailItem>
        {order.notes && <DetailItem label="Notes for the vendor">{order.notes}</DetailItem>}
      </DetailList>

      <section aria-labelledby="order-lines-heading" className="space-y-3">
        <h2 id="order-lines-heading" className="font-medium">
          Items
        </h2>
        <Card padding="none">
          <PurchaseOrderLines order={order} />
        </Card>
      </section>

      {dialog === 'RECEIVE' && (
        <ReceiveDialog
          order={order}
          open
          onClose={() => {
            setDialog(null);
          }}
          onReceived={(updated) => {
            showNotice(receiptNotice(updated));
          }}
        />
      )}
      <CancelOrderDialog
        order={order}
        open={dialog === 'CANCEL'}
        onClose={() => {
          setDialog(null);
        }}
        onCancelled={(updated) => {
          showNotice(
            `${updated.number} cancelled; ${updated.requisition.number} is back to be ordered again`,
          );
        }}
      />
    </div>
  );
}

export function PurchaseOrderDetailPage() {
  const { id = '' } = useParams();
  const order = usePurchaseOrder(id);
  const back = useBackLink(ALL_ORDERS);

  return (
    <div className="max-w-5xl space-y-4">
      <NavigationNotice />
      {!order.data && <PageHeader back={back} title="Purchase order" />}
      {order.isPending && <LoadingState label="Loading purchase order…" />}
      {order.isError && (
        <ErrorState
          title="Could not load this purchase order"
          error={order.error}
          onRetry={() => void order.refetch()}
        />
      )}
      {order.data && <OrderDetails order={order.data} />}
    </div>
  );
}
