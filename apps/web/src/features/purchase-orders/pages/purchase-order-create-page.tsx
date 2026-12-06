import {
  MAX_PAGE_SIZE,
  PURCHASE_ORDER_ROLES,
  type RequisitionDetail,
  type RequisitionSortField,
  type RequisitionSummary,
  type SortOrder,
  hasRole,
} from '@procurement/shared';
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { NoAccess } from '@/components/access';
import { type Column, DataTable } from '@/components/data-table/data-table';
import { DetailItem, DetailList } from '@/components/detail-list';
import { OriginLink } from '@/components/origin-link';
import { PageHeader } from '@/components/page-header';
import { ErrorState, LoadingState } from '@/components/page-states';
import { RequisitionStatusBadge } from '@/components/requisition-status-badge';
import { Alert } from '@/components/ui/alert';
import { ButtonLink } from '@/components/ui/button-link';
import { TextLink } from '@/components/ui/text-link';
import { useCurrentUser } from '@/lib/current-user-context';
import { formatDate, formatMoney } from '@/lib/format';
import { useBackLink } from '@/lib/navigation-origin';
import { useRequisition, useRequisitions } from '@/features/requisitions/api';
import { useCreatePurchaseOrder } from '../api';
import { PurchaseOrderForm } from '../components/purchase-order-form';

const ALL_ORDERS = { to: '/purchase-orders', label: 'All purchase orders' };
const PICKER_PAGE_SIZE = Math.min(20, MAX_PAGE_SIZE);

const orderLink = (requisitionId: string) => `/purchase-orders/new?requisitionId=${requisitionId}`;

const PICKER_COLUMNS: Column<RequisitionSummary, RequisitionSortField>[] = [
  {
    id: 'number',
    header: 'Requisition',
    sortField: 'number',
    cell: (pr) => (
      <OriginLink
        backLabel="Back to new purchase order"
        to={`/requisitions/${pr.id}`}
        variant="subtle"
        className="whitespace-nowrap"
      >
        {pr.number}
      </OriginLink>
    ),
  },
  { id: 'department', header: 'Department', cell: (pr) => pr.department.name },
  { id: 'requester', header: 'Requester', cell: (pr) => pr.requester.name },
  {
    id: 'vendor',
    header: 'Preferred vendor',
    cell: (pr) => pr.preferredVendor?.name ?? 'No preference',
  },
  {
    id: 'requiredBy',
    header: 'Required by',
    sortField: 'requiredBy',
    cell: (pr) => formatDate(pr.requiredBy),
    className: 'whitespace-nowrap',
  },
  {
    id: 'total',
    header: 'Est. total',
    sortField: 'totalAmount',
    cell: (pr) => formatMoney(pr.totalAmount),
    className: 'text-right whitespace-nowrap tabular-nums',
  },
  {
    id: 'order',
    header: 'Order',
    cell: (pr) => (
      <ButtonLink to={orderLink(pr.id)} size="sm" variant="outline">
        Order {pr.number}
      </ButtonLink>
    ),
    className: 'text-right',
  },
];

/** Approved requisitions not yet ordered, the most urgent first. */
function ApprovedRequisitionPicker() {
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState<RequisitionSortField>('requiredBy');
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');
  const requisitions = useRequisitions({
    status: ['APPROVED'],
    sortBy,
    sortOrder,
    page,
    pageSize: PICKER_PAGE_SIZE,
  });
  return (
    <section aria-labelledby="picker-heading" className="space-y-3">
      <h2 id="picker-heading" className="font-medium">
        Approved requisitions waiting for an order
      </h2>
      <DataTable
        caption="Approved requisitions waiting for an order"
        columns={PICKER_COLUMNS}
        rowKey={(pr) => pr.id}
        rows={requisitions.data?.data}
        meta={requisitions.data?.meta}
        isPending={requisitions.isPending}
        error={requisitions.error}
        onRetry={() => void requisitions.refetch()}
        sort={{
          sortBy,
          sortOrder,
          onSort: (field, order) => {
            setSortBy(field);
            setSortOrder(order);
            setPage(1);
          },
        }}
        onPageChange={setPage}
        empty={{
          title: 'Nothing to order',
          description: 'Every approved requisition already has a purchase order.',
        }}
      />
    </section>
  );
}

/** Why a requisition cannot be ordered, with a way on. */
function NotOrderable({ requisition }: { requisition: RequisitionDetail }) {
  // Cancelled orders do not count: their requisition went back to be ordered again.
  const order = requisition.purchaseOrders.findLast((po) => po.status !== 'CANCELLED');
  return (
    <Alert padding="roomy">
      <span className="flex flex-wrap items-center gap-2">
        {requisition.number} is <RequisitionStatusBadge status={requisition.status} />
        {order ? (
          <>
            and already ordered on{' '}
            <TextLink to={`/purchase-orders/${order.id}`}>{order.number}</TextLink>.
          </>
        ) : (
          'and can be ordered only once it is approved.'
        )}
      </span>
    </Alert>
  );
}

function OrderRequisition({ requisitionId }: { requisitionId: string }) {
  const requisition = useRequisition(requisitionId);
  const createOrder = useCreatePurchaseOrder();
  const navigate = useNavigate();
  const back = useBackLink(ALL_ORDERS);

  if (requisition.isPending) return <LoadingState label="Loading requisition…" />;
  if (requisition.isError) {
    return (
      <ErrorState
        title="Could not load this requisition"
        error={requisition.error}
        onRetry={() => void requisition.refetch()}
      />
    );
  }
  const pr = requisition.data;
  const canOrder = pr.allowedActions.includes('CREATE_PO');

  return (
    <div className="space-y-6">
      <PageHeader
        back={back}
        title={`Order ${pr.number}`}
        description={`For ${pr.department.name}, raised by ${pr.requester.name}.`}
      />
      <DetailList>
        <DetailItem label="Required by">{formatDate(pr.requiredBy)}</DetailItem>
        <DetailItem label="Estimated total">{formatMoney(pr.totalAmount)}</DetailItem>
        <DetailItem label="Justification">
          <span className="whitespace-pre-line">{pr.justification}</span>
        </DetailItem>
      </DetailList>
      {canOrder ? (
        <PurchaseOrderForm
          requisition={pr}
          cancelTo={back.to}
          onSubmit={async (values) => {
            const order = await createOrder.mutateAsync(values);
            await navigate(`/purchase-orders/${order.id}`, {
              state: { notice: `${order.number} raised and sent to ${order.vendor.name}` },
            });
          }}
        />
      ) : (
        <NotOrderable requisition={pr} />
      )}
    </div>
  );
}

export function PurchaseOrderCreatePage() {
  const { currentUser } = useCurrentUser();
  const [params] = useSearchParams();
  const requisitionId = params.get('requisitionId');

  if (!hasRole(currentUser.role, PURCHASE_ORDER_ROLES)) {
    return (
      <NoAccess
        action="raise purchase orders"
        allowedRoles={PURCHASE_ORDER_ROLES}
        back={{ to: '/purchase-orders', label: 'Back to purchase orders' }}
      />
    );
  }

  return (
    <div className="max-w-5xl space-y-6">
      {requisitionId ? (
        <OrderRequisition key={requisitionId} requisitionId={requisitionId} />
      ) : (
        <>
          <PageHeader
            title="New purchase order"
            description="Choose the approved requisition to order. Its lines become the order's lines."
            back={ALL_ORDERS}
          />
          <ApprovedRequisitionPicker />
        </>
      )}
    </div>
  );
}
