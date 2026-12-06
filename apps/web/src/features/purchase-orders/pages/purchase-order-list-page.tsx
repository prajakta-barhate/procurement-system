import {
  PURCHASE_ORDER_ROLES,
  PURCHASE_ORDER_STATUSES,
  PURCHASE_ORDER_STATUS_LABELS,
  type PurchaseOrderListQuery,
  type PurchaseOrderSortField,
  type PurchaseOrderSummary,
  hasRole,
  purchaseOrderListQuerySchema,
} from '@procurement/shared';
import { Plus } from 'lucide-react';
import { useMemo } from 'react';
import { ViewOnlyHint } from '@/components/access';
import { ClearFiltersButton } from '@/components/data-table/clear-filters-button';
import { ColumnFilter } from '@/components/data-table/column-filter';
import { type Column, DataTable } from '@/components/data-table/data-table';
import { DateRangeFilter } from '@/components/data-table/date-range-filter';
import { SearchInput } from '@/components/data-table/search-input';
import { NavigationNotice } from '@/components/notice';
import { OriginLink } from '@/components/origin-link';
import { PageHeader } from '@/components/page-header';
import { PurchaseOrderStatusBadge } from '@/components/purchase-order-status-badge';
import { ButtonLink } from '@/components/ui/button-link';
import { useListQuery } from '@/hooks/use-list-query';
import { useCurrentUser } from '@/lib/current-user-context';
import { formatDate, formatMoney } from '@/lib/format';
import { useAllVendors } from '@/features/vendors/api';
import { usePurchaseOrders } from '../api';

const BACK_LABEL = 'All purchase orders';

type Filters = Pick<PurchaseOrderListQuery, 'status' | 'vendorId'>;

/** Every vendor by name for the vendor filter; orders may be with one deactivated since. */
function useVendorChoices() {
  const vendors = useAllVendors();
  return useMemo(() => {
    const rows = vendors.data?.data ?? [];
    return {
      ids: rows.map((vendor) => vendor.id),
      labels: Object.fromEntries(
        rows.map((vendor) => [
          vendor.id,
          vendor.status === 'ACTIVE' ? vendor.name : `${vendor.name} (inactive)`,
        ]),
      ),
    };
  }, [vendors.data]);
}

function usePurchaseOrderColumns(
  filters: Filters,
  onFilter: (changes: Filters) => void,
): Column<PurchaseOrderSummary, PurchaseOrderSortField>[] {
  const vendors = useVendorChoices();
  return [
    {
      id: 'number',
      header: 'Number',
      sortField: 'number',
      cell: (po) => (
        <OriginLink
          backLabel={BACK_LABEL}
          to={`/purchase-orders/${po.id}`}
          variant="subtle"
          className="whitespace-nowrap"
        >
          {po.number}
        </OriginLink>
      ),
    },
    {
      id: 'vendor',
      header: 'Vendor',
      cell: (po) => po.vendor.name,
      filter: (
        <ColumnFilter
          label="Vendor"
          options={vendors.ids}
          labels={vendors.labels}
          value={filters.vendorId}
          onChange={(vendorId) => {
            onFilter({ vendorId });
          }}
        />
      ),
    },
    {
      id: 'requisition',
      header: 'Requisition',
      cell: (po) => (
        <OriginLink
          backLabel={BACK_LABEL}
          to={`/requisitions/${po.requisition.id}`}
          variant="subtle"
          className="whitespace-nowrap"
        >
          {po.requisition.number}
        </OriginLink>
      ),
    },
    { id: 'department', header: 'Department', cell: (po) => po.department.name },
    {
      id: 'orderDate',
      header: 'Ordered',
      sortField: 'orderDate',
      cell: (po) => formatDate(po.orderDate),
      className: 'whitespace-nowrap',
    },
    {
      id: 'expected',
      header: 'Expected',
      sortField: 'expectedDeliveryDate',
      cell: (po) => (po.expectedDeliveryDate ? formatDate(po.expectedDeliveryDate) : '—'),
      className: 'whitespace-nowrap',
    },
    {
      id: 'total',
      header: 'Total',
      sortField: 'totalAmount',
      cell: (po) => formatMoney(po.totalAmount),
      className: 'text-right whitespace-nowrap tabular-nums',
    },
    {
      id: 'received',
      header: 'Received',
      cell: (po) => (po.status === 'CANCELLED' ? '—' : `${String(po.receivedPercent)}%`),
      className: 'text-right tabular-nums',
    },
    {
      id: 'status',
      header: 'Status',
      cell: (po) => <PurchaseOrderStatusBadge status={po.status} />,
      filter: (
        <ColumnFilter
          label="Status"
          options={PURCHASE_ORDER_STATUSES}
          labels={PURCHASE_ORDER_STATUS_LABELS}
          value={filters.status}
          onChange={(status) => {
            onFilter({ status });
          }}
        />
      ),
    },
  ];
}

export function PurchaseOrderListPage() {
  const { query, update } = useListQuery(purchaseOrderListQuerySchema);
  const orders = usePurchaseOrders(query);
  const columns = usePurchaseOrderColumns(query, update);
  const canCreate = hasRole(useCurrentUser().currentUser.role, PURCHASE_ORDER_ROLES);
  const hasColumnFilters = Boolean(query.status ?? query.vendorId);
  const isFiltered = Boolean(query.search ?? query.from ?? query.to) || hasColumnFilters;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Purchase orders"
        description="Orders sent to vendors for approved requisitions, and what has arrived."
        actions={
          canCreate ? (
            <ButtonLink to="/purchase-orders/new">
              <Plus aria-hidden className="size-4" />
              New purchase order
            </ButtonLink>
          ) : (
            <ViewOnlyHint action="raise purchase orders" allowedRoles={PURCHASE_ORDER_ROLES} />
          )
        }
      />

      <NavigationNotice />

      <div className="flex flex-wrap gap-2">
        <SearchInput
          label="Search number, vendor or requisition"
          value={query.search ?? ''}
          onSearch={(search) => {
            update({ search });
          }}
        />
        <DateRangeFilter label="Ordered" from={query.from} to={query.to} onChange={update} />
        {hasColumnFilters && (
          <ClearFiltersButton
            onClear={() => {
              update({ status: undefined, vendorId: undefined });
            }}
          />
        )}
      </div>

      <DataTable
        caption="Purchase orders"
        columns={columns}
        rowKey={(po) => po.id}
        rows={orders.data?.data}
        meta={orders.data?.meta}
        isPending={orders.isPending}
        error={orders.error}
        onRetry={() => void orders.refetch()}
        sort={{
          sortBy: query.sortBy,
          sortOrder: query.sortOrder,
          onSort: (sortBy, sortOrder) => {
            update({ sortBy, sortOrder });
          },
        }}
        onPageChange={(page) => {
          update({ page });
        }}
        empty={
          isFiltered
            ? {
                title: 'No purchase orders match',
                description: 'Try another search or clear the filters.',
              }
            : {
                title: 'No purchase orders yet',
                description: 'Orders appear here once an approved requisition is ordered.',
                ...(canCreate && {
                  action: (
                    <ButtonLink to="/purchase-orders/new">
                      Raise the first purchase order
                    </ButtonLink>
                  ),
                }),
              }
        }
      />
    </div>
  );
}
