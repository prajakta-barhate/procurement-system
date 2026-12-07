import { PAYMENT_TERMS_LABELS, type PurchaseOrderDetail } from '@procurement/shared';
import { Printer } from 'lucide-react';
import { useParams } from 'react-router';
import { ErrorState, LoadingState } from '@/components/page-states';
import { PageHeader } from '@/components/page-header';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { TextLink } from '@/components/ui/text-link';
import { mutedTextVariants } from '@/components/ui/variants';
import { formatDate } from '@/lib/format';
import { usePurchaseOrder } from '../api';
import { PurchaseOrderLines } from '../components/purchase-order-lines';

function Party({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1 text-sm">
      <h2 className={`font-medium tracking-wide uppercase ${mutedTextVariants({ size: 'xs' })}`}>
        {title}
      </h2>
      {children}
    </div>
  );
}

/** The order as the vendor receives it: no receipts, no app chrome when printed. */
function PrintableOrder({ order }: { order: PurchaseOrderDetail }) {
  const { vendor } = order;
  return (
    <article className="space-y-6">
      <TextLink to={`/purchase-orders/${order.id}`} className="text-sm print:hidden">
        Back to {order.number}
      </TextLink>

      <PageHeader
        title={`Purchase order ${order.number}`}
        description={`Issued by Procurement, for ${order.department.name}`}
        actions={
          <span className="print:hidden">
            <Button
              onClick={() => {
                window.print();
              }}
            >
              <Printer aria-hidden className="size-4" />
              Print
            </Button>
          </span>
        }
      />
      {order.status === 'CANCELLED' && <Alert>This order is cancelled; do not supply.</Alert>}

      <header className="flex flex-wrap items-start justify-between gap-4">
        <dl className="grid grid-cols-[auto_auto] gap-x-4 gap-y-1 text-sm">
          <dt className={mutedTextVariants()}>Order date</dt>
          <dd>{formatDate(order.orderDate)}</dd>
          <dt className={mutedTextVariants()}>Deliver by</dt>
          <dd>
            {order.expectedDeliveryDate ? formatDate(order.expectedDeliveryDate) : 'To agree'}
          </dd>
          <dt className={mutedTextVariants()}>Requisition</dt>
          <dd>{order.requisition.number}</dd>
          <dt className={mutedTextVariants()}>Payment terms</dt>
          <dd>{PAYMENT_TERMS_LABELS[vendor.paymentTerms]}</dd>
        </dl>
      </header>

      <div className="grid gap-6 sm:grid-cols-2">
        <Party title="Vendor">
          <p className="font-medium">
            {vendor.name} ({vendor.code})
          </p>
          <p className="whitespace-pre-line">{vendor.address}</p>
          <p>GSTIN {vendor.gstin}</p>
          <p>
            {vendor.email} · {vendor.phone}
          </p>
        </Party>
        <Party title="Ordered by">
          <p className="font-medium">Procurement, for {order.department.name}</p>
          <p>Raised by {order.createdBy.name}</p>
        </Party>
      </div>

      <PurchaseOrderLines order={order} showReceipts={false} />

      {order.notes && (
        <Party title="Notes">
          <p className="whitespace-pre-line">{order.notes}</p>
        </Party>
      )}
    </article>
  );
}

export function PurchaseOrderPrintPage() {
  const { id = '' } = useParams();
  const order = usePurchaseOrder(id);

  return (
    <main className="mx-auto max-w-4xl bg-white px-6 py-8 print:p-0">
      {order.isPending && <LoadingState label="Loading purchase order…" />}
      {order.isError && (
        <ErrorState
          title="Could not load this purchase order"
          error={order.error}
          onRetry={() => void order.refetch()}
        />
      )}
      {order.data && <PrintableOrder order={order.data} />}
    </main>
  );
}
