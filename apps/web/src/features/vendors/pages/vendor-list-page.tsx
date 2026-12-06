import {
  PAYMENT_TERMS,
  PAYMENT_TERMS_LABELS,
  RECORD_STATUSES,
  RECORD_STATUS_LABELS,
  type Vendor,
  type VendorListQuery,
  type VendorSortField,
  MASTER_DATA_MANAGER_ROLES,
  vendorListQuerySchema,
} from '@procurement/shared';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { OriginLink } from '@/components/origin-link';
import { ViewOnlyHint } from '@/components/access';
import { type Column, DataTable } from '@/components/data-table/data-table';
import { ClearFiltersButton } from '@/components/data-table/clear-filters-button';
import { ColumnFilter } from '@/components/data-table/column-filter';
import { RecordActions } from '@/components/data-table/record-actions';
import { SearchInput } from '@/components/data-table/search-input';
import { NavigationNotice } from '@/components/notice';
import { PageHeader } from '@/components/page-header';
import { ButtonLink } from '@/components/ui/button-link';
import { mutedTextVariants } from '@/components/ui/variants';
import { useListQuery } from '@/hooks/use-list-query';
import { formatDate } from '@/lib/format';
import { useDeleteVendor, useVendors } from '../api';
import { useMasterDataPermissions } from '@/hooks/use-master-data-permissions';
import { RecordStatusBadge } from '@/components/record-status-badge';
import { DeleteRecordDialog } from '@/components/delete-record-dialog';

const DELETE_DESCRIPTION =
  'The vendor disappears from lists and can no longer be used. Past records that mention it are kept.';

type Filters = Pick<VendorListQuery, 'status' | 'paymentTerms'>;

function useVendorColumns(
  filters: Filters,
  onFilter: (changes: Filters) => void,
  onDelete: (vendor: Vendor) => void,
): Column<Vendor, VendorSortField>[] {
  const { canEdit, canDelete } = useMasterDataPermissions();

  const columns: Column<Vendor, VendorSortField>[] = [
    {
      id: 'code',
      header: 'Code',
      sortField: 'code',
      cell: (v) => <span className="font-mono text-xs">{v.code}</span>,
    },
    {
      id: 'name',
      header: 'Vendor',
      sortField: 'name',
      cell: (v) => (
        <div>
          <OriginLink backLabel="All vendors" to={`/vendors/${v.id}`} variant="subtle">
            {v.name}
          </OriginLink>
          <p className={mutedTextVariants()}>{v.contactPerson}</p>
        </div>
      ),
    },
    {
      id: 'gstin',
      header: 'GSTIN',
      cell: (v) => <span className="font-mono text-xs">{v.gstin}</span>,
    },
    {
      id: 'terms',
      header: 'Payment terms',
      cell: (v) => PAYMENT_TERMS_LABELS[v.paymentTerms],
      filter: (
        <ColumnFilter
          label="Payment terms"
          options={PAYMENT_TERMS}
          labels={PAYMENT_TERMS_LABELS}
          value={filters.paymentTerms}
          onChange={(paymentTerms) => {
            onFilter({ paymentTerms });
          }}
        />
      ),
    },
    {
      id: 'status',
      header: 'Status',
      cell: (v) => <RecordStatusBadge status={v.status} />,
      filter: (
        <ColumnFilter
          label="Status"
          options={RECORD_STATUSES}
          labels={RECORD_STATUS_LABELS}
          value={filters.status}
          onChange={(status) => {
            onFilter({ status });
          }}
        />
      ),
    },
    {
      id: 'updated',
      header: 'Updated',
      sortField: 'updatedAt',
      cell: (v) => formatDate(v.updatedAt),
      className: 'whitespace-nowrap',
    },
  ];

  if (canEdit || canDelete) {
    columns.push({
      id: 'actions',
      header: 'Actions',
      className: 'text-right',
      cell: (v) => (
        <RecordActions
          name={v.name}
          editTo={canEdit ? `/vendors/${v.id}/edit` : undefined}
          onDelete={
            canDelete
              ? () => {
                  onDelete(v);
                }
              : undefined
          }
        />
      ),
    });
  }
  return columns;
}

export function VendorListPage() {
  const { query, update } = useListQuery(vendorListQuerySchema);
  const vendors = useVendors(query);
  const [toDelete, setToDelete] = useState<Vendor | null>(null);
  const deletion = useDeleteVendor();
  const columns = useVendorColumns(query, update, setToDelete);
  const canCreate = useMasterDataPermissions().canEdit;
  const hasColumnFilters = Boolean(query.status ?? query.paymentTerms);
  const isFiltered = Boolean(query.search) || hasColumnFilters;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Vendors"
        description="Suppliers you can raise requisitions and orders with."
        actions={
          canCreate ? (
            <ButtonLink to="/vendors/new">
              <Plus aria-hidden className="size-4" />
              Add vendor
            </ButtonLink>
          ) : (
            <ViewOnlyHint action="add or edit vendors" allowedRoles={MASTER_DATA_MANAGER_ROLES} />
          )
        }
      />

      <NavigationNotice />

      <div className="flex flex-wrap gap-2">
        <SearchInput
          label="Search name, code, contact or GSTIN"
          value={query.search ?? ''}
          onSearch={(search) => {
            update({ search });
          }}
        />
        {hasColumnFilters && (
          <ClearFiltersButton
            onClear={() => {
              update({ status: undefined, paymentTerms: undefined });
            }}
          />
        )}
      </div>

      <DataTable
        caption="Vendors"
        columns={columns}
        rowKey={(v) => v.id}
        rows={vendors.data?.data}
        meta={vendors.data?.meta}
        isPending={vendors.isPending}
        error={vendors.error}
        onRetry={() => void vendors.refetch()}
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
                title: 'No vendors match',
                description: 'Try another search or clear the filters.',
              }
            : {
                title: 'No vendors yet',
                description: 'Vendors you add appear here.',
                ...(canCreate && {
                  action: <ButtonLink to="/vendors/new">Add the first vendor</ButtonLink>,
                }),
              }
        }
      />

      <DeleteRecordDialog
        record={toDelete}
        noun="vendor"
        description={DELETE_DESCRIPTION}
        deletion={deletion}
        onClose={() => {
          setToDelete(null);
        }}
        onDeleted={() => {
          setToDelete(null);
        }}
      />
    </div>
  );
}
