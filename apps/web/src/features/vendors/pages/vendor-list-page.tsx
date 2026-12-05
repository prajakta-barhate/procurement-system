import {
  PAYMENT_TERMS_LABELS,
  RECORD_STATUSES,
  RECORD_STATUS_LABELS,
  type Vendor,
  type VendorSortField,
  vendorListQuerySchema,
} from '@procurement/shared';
import { Eye, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { type Column, DataTable } from '@/components/data-table/data-table';
import { SearchInput } from '@/components/data-table/search-input';
import { NavigationNotice } from '@/components/notice';
import { NativeSelect } from '@/components/ui/input';
import { useListQuery } from '@/hooks/use-list-query';
import { formatDate } from '@/lib/format';
import { useVendors } from '../api';
import { DeleteVendorDialog } from '../components/delete-vendor-dialog';
import { useVendorPermissions } from '../components/vendor-permissions';
import { VendorStatusBadge } from '../components/vendor-status-badge';

const linkButton =
  'inline-flex h-10 items-center gap-2 rounded-md bg-brand px-4 text-sm font-medium text-brand-foreground hover:bg-brand/90';

function useVendorColumns(onDelete: (vendor: Vendor) => void): Column<Vendor, VendorSortField>[] {
  const { canEdit, canDelete } = useVendorPermissions();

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
          <Link to={`/vendors/${v.id}`} className="font-medium text-brand hover:underline">
            {v.name}
          </Link>
          <p className="text-slate-500">{v.contactPerson}</p>
        </div>
      ),
    },
    {
      id: 'gstin',
      header: 'GSTIN',
      cell: (v) => <span className="font-mono text-xs">{v.gstin}</span>,
    },
    { id: 'terms', header: 'Payment terms', cell: (v) => PAYMENT_TERMS_LABELS[v.paymentTerms] },
    { id: 'status', header: 'Status', cell: (v) => <VendorStatusBadge status={v.status} /> },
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
        <div className="flex justify-end gap-1">
          {canEdit && (
            <Link
              to={`/vendors/${v.id}/edit`}
              aria-label={`Edit ${v.name}`}
              className="inline-flex size-9 items-center justify-center rounded-md hover:bg-slate-100"
            >
              <Pencil aria-hidden className="size-4" />
            </Link>
          )}
          {canDelete && (
            <button
              type="button"
              aria-label={`Delete ${v.name}`}
              onClick={() => {
                onDelete(v);
              }}
              className="inline-flex size-9 items-center justify-center rounded-md text-red-700 hover:bg-red-50"
            >
              <Trash2 aria-hidden className="size-4" />
            </button>
          )}
        </div>
      ),
    });
  }
  return columns;
}

export function VendorListPage() {
  const { query, update } = useListQuery(vendorListQuerySchema);
  const vendors = useVendors(query);
  const [toDelete, setToDelete] = useState<Vendor | null>(null);
  const columns = useVendorColumns(setToDelete);
  const canCreate = useVendorPermissions().canEdit;
  const isFiltered = Boolean(query.search ?? query.status);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Vendors</h1>
          <p className="text-sm text-slate-600">
            Suppliers you can raise requisitions and orders with.
          </p>
        </div>
        {canCreate ? (
          <Link to="/vendors/new" className={linkButton}>
            <Plus aria-hidden className="size-4" />
            Add vendor
          </Link>
        ) : (
          <p className="flex items-center gap-1.5 text-sm text-slate-600">
            <Eye aria-hidden className="size-4" />
            View only. Switch to Purchase officer or Admin to add or edit vendors.
          </p>
        )}
      </div>

      <NavigationNotice />

      <div className="flex flex-wrap gap-2">
        <SearchInput
          label="Search name, code, contact or GSTIN"
          value={query.search ?? ''}
          onSearch={(search) => {
            update({ search });
          }}
        />
        <NativeSelect
          aria-label="Status"
          value={query.status ?? ''}
          onChange={(event) => {
            update({ status: event.target.value });
          }}
          className="w-auto"
        >
          <option value="">All statuses</option>
          {RECORD_STATUSES.map((status) => (
            <option key={status} value={status}>
              {RECORD_STATUS_LABELS[status]}
            </option>
          ))}
        </NativeSelect>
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
                description: 'Try another search or clear the status filter.',
              }
            : {
                title: 'No vendors yet',
                description: 'Vendors you add appear here.',
                ...(canCreate && {
                  action: (
                    <Link to="/vendors/new" className={linkButton}>
                      Add the first vendor
                    </Link>
                  ),
                }),
              }
        }
      />

      <DeleteVendorDialog
        vendor={toDelete}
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
