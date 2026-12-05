import {
  PAYMENT_TERMS_LABELS,
  RECORD_STATUSES,
  RECORD_STATUS_LABELS,
  VENDOR_DELETE_ROLES,
  VENDOR_MANAGER_ROLES,
  type Vendor,
  type VendorSortField,
  hasRole,
  vendorListQuerySchema,
} from '@procurement/shared';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { type Column, DataTable } from '@/components/data-table/data-table';
import { SearchInput } from '@/components/data-table/search-input';
import { NavigationNotice } from '@/components/notice';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { NativeSelect } from '@/components/ui/input';
import { useListQuery } from '@/hooks/use-list-query';
import { useCurrentUser } from '@/lib/current-user-context';
import { formatDate } from '@/lib/format';
import { useDeleteVendor, useVendors } from '../api';
import { VendorStatusBadge } from '../components/vendor-status-badge';

const linkButton =
  'inline-flex h-10 items-center gap-2 rounded-md bg-brand px-4 text-sm font-medium text-brand-foreground hover:bg-brand/90';

function useVendorColumns(onDelete: (vendor: Vendor) => void): Column<Vendor, VendorSortField>[] {
  const { role } = useCurrentUser().currentUser;
  const canEdit = hasRole(role, VENDOR_MANAGER_ROLES);
  const canDelete = hasRole(role, VENDOR_DELETE_ROLES);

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
          <p className="font-medium">{v.name}</p>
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
  const { role } = useCurrentUser().currentUser;
  const { query, update } = useListQuery(vendorListQuerySchema);
  const vendors = useVendors(query);
  const deleteVendor = useDeleteVendor();
  const [toDelete, setToDelete] = useState<Vendor | null>(null);
  const columns = useVendorColumns(setToDelete);
  const canCreate = hasRole(role, VENDOR_MANAGER_ROLES);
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
        {canCreate && (
          <Link to="/vendors/new" className={linkButton}>
            <Plus aria-hidden className="size-4" />
            Add vendor
          </Link>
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

      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(open) => {
          if (!open) {
            setToDelete(null);
            deleteVendor.reset();
          }
        }}
        title={`Delete ${toDelete?.name ?? 'vendor'}?`}
        description="The vendor disappears from lists and can no longer be used. Past records that mention it are kept."
        confirmLabel="Delete vendor"
        pendingLabel="Deleting…"
        isPending={deleteVendor.isPending}
        error={deleteVendor.error?.message}
        onConfirm={() => {
          if (!toDelete) return;
          deleteVendor.mutate(toDelete, {
            onSuccess: () => {
              setToDelete(null);
            },
          });
        }}
      />
    </div>
  );
}
