import {
  APPROVER_ROLES,
  type ApprovalInboxItem,
  type DashboardQuery,
  type DashboardSummary,
  PURCHASE_ORDER_ROLES,
  PURCHASE_ORDER_STATUS_LABELS,
  type PurchaseOrderSummary,
  REQUISITION_STATUS_LABELS,
  dashboardQuerySchema,
  hasRole,
  todayIsoDate,
} from '@procurement/shared';
import { useMemo } from 'react';
import { ClearFiltersButton } from '@/components/data-table/clear-filters-button';
import { DateRangeFilter } from '@/components/data-table/date-range-filter';
import { type Column, Table } from '@/components/data-table/table';
import { OriginLink } from '@/components/origin-link';
import { PageHeader } from '@/components/page-header';
import { EmptyState, ErrorState, LoadingState } from '@/components/page-states';
import { PurchaseOrderStatusBadge } from '@/components/purchase-order-status-badge';
import { RequisitionStatusBadge } from '@/components/requisition-status-badge';
import { StatTile } from '@/components/stat-tile';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { NativeSelect } from '@/components/ui/input';
import { TextLink } from '@/components/ui/text-link';
import { mutedTextVariants } from '@/components/ui/variants';
import { useListQuery } from '@/hooks/use-list-query';
import { useCurrentUser } from '@/lib/current-user-context';
import { toQueryString } from '@/lib/api-client';
import { formatCompactMoney, formatDate, formatMoney } from '@/lib/format';
import { useDashboardSummary } from '../api';
import { type StatusBar, StatusBars } from '../components/status-bars';

const BACK_LABEL = 'Back to dashboard';
const AWAITING_STATUSES = ['SUBMITTED', 'MANAGER_APPROVED'] as const;
const OPEN_ORDER_STATUSES = ['ISSUED', 'PARTIALLY_RECEIVED'] as const;

/** A list's URL with the dashboard's filters carried over (where the list has them). */
function listLink(path: string, params: Record<string, string | readonly string[] | undefined>) {
  return `${path}${toQueryString(params)}`;
}

const days = (count: number) => `${String(count)} ${count === 1 ? 'day' : 'days'}`;

/** Departments of the demo users, by name, for the filter. */
function useDepartments() {
  const { users } = useCurrentUser();
  return useMemo(() => {
    const byId = new Map(users.map((user) => [user.department.id, user.department.name]));
    return [...byId].sort(([, a], [, b]) => a.localeCompare(b));
  }, [users]);
}

function Filters({
  query,
  onChange,
}: {
  query: DashboardQuery;
  onChange: (changes: Partial<Record<keyof DashboardQuery, string>>) => void;
}) {
  const departments = useDepartments();
  const isFiltered = Boolean(query.from ?? query.to ?? query.departmentId);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <NativeSelect
        aria-label="Department"
        value={query.departmentId ?? ''}
        onChange={(event) => {
          onChange({ departmentId: event.target.value });
        }}
        className="w-auto"
      >
        <option value="">All departments</option>
        {departments.map(([id, name]) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </NativeSelect>
      <DateRangeFilter
        label="Raised or ordered"
        from={query.from}
        to={query.to}
        onChange={onChange}
      />
      {isFiltered && (
        <ClearFiltersButton
          onClear={() => {
            onChange({ from: '', to: '', departmentId: '' });
          }}
        />
      )}
    </div>
  );
}

function KeyFigures({ summary, query }: { summary: DashboardSummary; query: DashboardQuery }) {
  const { role } = useCurrentUser().currentUser;
  const { awaitingApproval, approvedWithoutPo, openPurchaseOrders } = summary;
  const filters = { departmentId: query.departmentId, from: query.from, to: query.to };
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <StatTile
        label="Awaiting approval"
        value={awaitingApproval.count}
        detail={`${formatMoney(awaitingApproval.totalAmount)} requested`}
        link={
          hasRole(role, APPROVER_ROLES)
            ? { to: '/approvals', label: 'Open approvals' }
            : {
                to: listLink('/requisitions', { ...filters, status: AWAITING_STATUSES }),
                label: 'See requisitions',
              }
        }
      />
      <StatTile
        label="Approved, not yet ordered"
        value={approvedWithoutPo.count}
        detail={`${formatMoney(approvedWithoutPo.totalAmount)} to order`}
        link={
          hasRole(role, PURCHASE_ORDER_ROLES)
            ? { to: '/purchase-orders/new', label: 'Raise purchase orders' }
            : {
                to: listLink('/requisitions', { ...filters, status: ['APPROVED'] }),
                label: 'See requisitions',
              }
        }
      />
      <StatTile
        label="Open purchase orders"
        value={openPurchaseOrders.count}
        detail={`${formatMoney(openPurchaseOrders.totalAmount)} ordered`}
        link={{
          to: listLink('/purchase-orders', {
            from: query.from,
            to: query.to,
            status: OPEN_ORDER_STATUSES,
          }),
          label: 'See open orders',
        }}
      />
      <StatTile
        label="Still to be delivered"
        value={formatCompactMoney(openPurchaseOrders.valueToReceive)}
        detail={`${formatMoney(openPurchaseOrders.valueToReceive)} on open orders`}
      />
    </div>
  );
}

function statusCharts(summary: DashboardSummary, query: DashboardQuery) {
  const requisitions: StatusBar[] = summary.requisitionsByStatus.map((row) => ({
    key: row.status,
    label: REQUISITION_STATUS_LABELS[row.status],
    count: row.count,
    totalAmount: row.totalAmount,
    to: listLink('/requisitions', {
      status: [row.status],
      departmentId: query.departmentId,
      from: query.from,
      to: query.to,
    }),
  }));
  const orders: StatusBar[] = summary.purchaseOrdersByStatus.map((row) => ({
    key: row.status,
    label: PURCHASE_ORDER_STATUS_LABELS[row.status],
    count: row.count,
    totalAmount: row.totalAmount,
    to: listLink('/purchase-orders', { status: [row.status], from: query.from, to: query.to }),
  }));
  return { requisitions, orders };
}

const requisitionColumns = (waitLabel: string): Column<ApprovalInboxItem>[] => [
  {
    id: 'number',
    header: 'Requisition',
    cell: (pr) => (
      <OriginLink
        to={`/requisitions/${pr.id}`}
        backLabel={BACK_LABEL}
        variant="subtle"
        className="whitespace-nowrap"
      >
        {pr.number}
      </OriginLink>
    ),
  },
  { id: 'requester', header: 'Requester', cell: (pr) => pr.requester.name },
  { id: 'department', header: 'Department', cell: (pr) => pr.department.name },
  { id: 'status', header: 'Status', cell: (pr) => <RequisitionStatusBadge status={pr.status} /> },
  {
    id: 'total',
    header: 'Est. total',
    cell: (pr) => formatMoney(pr.totalAmount),
    className: 'text-right whitespace-nowrap tabular-nums',
  },
  {
    id: 'age',
    header: waitLabel,
    cell: (pr) => days(pr.ageDays),
    className: 'text-right whitespace-nowrap tabular-nums',
  },
];

function DeliveryDue({ order }: { order: PurchaseOrderSummary }) {
  if (!order.expectedDeliveryDate) return <span className={mutedTextVariants()}>Not agreed</span>;
  const overdue = order.expectedDeliveryDate < todayIsoDate();
  return (
    <span className="flex flex-wrap items-center gap-2 whitespace-nowrap">
      {formatDate(order.expectedDeliveryDate)}
      {overdue && <Badge tone="amber">Overdue</Badge>}
    </span>
  );
}

const orderColumns: Column<PurchaseOrderSummary>[] = [
  {
    id: 'number',
    header: 'Order',
    cell: (po) => (
      <OriginLink
        to={`/purchase-orders/${po.id}`}
        backLabel={BACK_LABEL}
        variant="subtle"
        className="whitespace-nowrap"
      >
        {po.number}
      </OriginLink>
    ),
  },
  { id: 'vendor', header: 'Vendor', cell: (po) => po.vendor.name },
  { id: 'status', header: 'Status', cell: (po) => <PurchaseOrderStatusBadge status={po.status} /> },
  { id: 'due', header: 'Expected', cell: (po) => <DeliveryDue order={po} /> },
  {
    id: 'received',
    header: 'Received',
    cell: (po) => `${String(po.receivedPercent)}%`,
    className: 'text-right tabular-nums',
  },
];

interface PendingTableProps<T> {
  id: string;
  title: string;
  description: string;
  rows: readonly T[];
  total: number;
  columns: Column<T>[];
  more: { to: string; label: string };
  empty: string;
}

/** The oldest few pending documents of one kind, with a link to all of them. */
function PendingTable<T extends { id: string }>({
  id,
  title,
  description,
  rows,
  total,
  columns,
  more,
  empty,
}: PendingTableProps<T>) {
  return (
    <section aria-labelledby={id} className="space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 id={id} className="font-medium">
            {title}
          </h2>
          <p className={mutedTextVariants()}>{description}</p>
        </div>
        {total > rows.length && (
          <TextLink to={more.to} className="text-sm">
            {more.label}
          </TextLink>
        )}
      </div>
      <Card padding="none">
        {rows.length === 0 ? (
          <EmptyState title={empty} description="Nothing is waiting here for the filters chosen." />
        ) : (
          <Table caption={title} columns={columns} rowKey={(row) => row.id} rows={rows} />
        )}
      </Card>
    </section>
  );
}

function DashboardContent({
  summary,
  query,
}: {
  summary: DashboardSummary;
  query: DashboardQuery;
}) {
  const charts = statusCharts(summary, query);
  const filters = { departmentId: query.departmentId, from: query.from, to: query.to };
  const { awaitingApproval, approvedWithoutPo, openPurchaseOrders } = summary;
  return (
    <div className="space-y-8">
      <KeyFigures summary={summary} query={query} />

      <div className="grid gap-4 lg:grid-cols-2">
        <StatusBars title="Requisitions by status" noun="requisitions" bars={charts.requisitions} />
        <StatusBars title="Purchase orders by status" noun="orders" bars={charts.orders} />
      </div>

      <PendingTable
        id="awaiting-heading"
        title="Waiting longest for approval"
        description={`${String(awaitingApproval.count)} waiting in all, the oldest first.`}
        rows={awaitingApproval.oldest}
        total={awaitingApproval.count}
        columns={requisitionColumns('Waiting')}
        more={{
          to: listLink('/requisitions', { ...filters, status: AWAITING_STATUSES }),
          label: `See all ${String(awaitingApproval.count)}`,
        }}
        empty="No requisitions awaiting approval"
      />
      <PendingTable
        id="approved-heading"
        title="Approved, waiting for a purchase order"
        description={`${String(approvedWithoutPo.count)} approved and not yet ordered, the oldest first.`}
        rows={approvedWithoutPo.oldest}
        total={approvedWithoutPo.count}
        columns={requisitionColumns('Since approval')}
        more={{
          to: listLink('/requisitions', { ...filters, status: ['APPROVED'] }),
          label: `See all ${String(approvedWithoutPo.count)}`,
        }}
        empty="Every approved requisition is ordered"
      />
      <PendingTable
        id="open-orders-heading"
        title="Open purchase orders, due soonest"
        description={`${String(openPurchaseOrders.count)} orders still to be delivered in full.`}
        rows={openPurchaseOrders.oldest}
        total={openPurchaseOrders.count}
        columns={orderColumns}
        more={{
          to: listLink('/purchase-orders', {
            from: query.from,
            to: query.to,
            status: OPEN_ORDER_STATUSES,
          }),
          label: `See all ${String(openPurchaseOrders.count)}`,
        }}
        empty="No open purchase orders"
      />
    </div>
  );
}

export function DashboardPage() {
  const { query, update } = useListQuery(dashboardQuerySchema);
  const summary = useDashboardSummary(query);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description="What is waiting for approval, for an order and for delivery."
      />
      <Filters query={query} onChange={update} />
      {summary.isPending && <LoadingState label="Loading the dashboard…" />}
      {summary.isError && (
        <ErrorState
          title="Could not load the dashboard"
          error={summary.error}
          onRetry={() => void summary.refetch()}
        />
      )}
      {summary.data && <DashboardContent summary={summary.data} query={query} />}
    </div>
  );
}
