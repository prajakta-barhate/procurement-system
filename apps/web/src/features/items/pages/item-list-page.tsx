import {
  ITEM_CATEGORIES,
  ITEM_CATEGORY_LABELS,
  type Item,
  type ItemListQuery,
  type ItemSortField,
  MASTER_DATA_MANAGER_ROLES,
  RECORD_STATUSES,
  RECORD_STATUS_LABELS,
  UNIT_OF_MEASURE_LABELS,
  itemListQuerySchema,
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
import { DeleteRecordDialog } from '@/components/delete-record-dialog';
import { NavigationNotice } from '@/components/notice';
import { PageHeader } from '@/components/page-header';
import { RecordStatusBadge } from '@/components/record-status-badge';
import { ButtonLink } from '@/components/ui/button-link';
import { useListQuery } from '@/hooks/use-list-query';
import { useMasterDataPermissions } from '@/hooks/use-master-data-permissions';
import { formatDate, formatMoney } from '@/lib/format';
import { useDeleteItem, useItems } from '../api';

const DELETE_DESCRIPTION =
  'The item disappears from lists and can no longer be requested. Past requisitions and orders keep it.';

type Filters = Pick<ItemListQuery, 'category' | 'status'>;

function useItemColumns(
  filters: Filters,
  onFilter: (changes: Filters) => void,
  onDelete: (item: Item) => void,
): Column<Item, ItemSortField>[] {
  const { canEdit, canDelete } = useMasterDataPermissions();

  const columns: Column<Item, ItemSortField>[] = [
    {
      id: 'code',
      header: 'Code',
      sortField: 'code',
      cell: (item) => <span className="font-mono text-xs">{item.code}</span>,
    },
    {
      id: 'name',
      header: 'Item',
      sortField: 'name',
      cell: (item) => (
        <OriginLink backLabel="All items" to={`/items/${item.id}`} variant="subtle">
          {item.name}
        </OriginLink>
      ),
    },
    {
      id: 'category',
      header: 'Category',
      cell: (item) => ITEM_CATEGORY_LABELS[item.category],
      filter: (
        <ColumnFilter
          label="Category"
          options={ITEM_CATEGORIES}
          labels={ITEM_CATEGORY_LABELS}
          value={filters.category}
          onChange={(category) => {
            onFilter({ category });
          }}
        />
      ),
    },
    { id: 'unit', header: 'Unit', cell: (item) => UNIT_OF_MEASURE_LABELS[item.unitOfMeasure] },
    {
      id: 'price',
      header: 'Est. unit price',
      sortField: 'estimatedUnitPrice',
      cell: (item) => formatMoney(item.estimatedUnitPrice),
      className: 'text-right whitespace-nowrap tabular-nums',
    },
    {
      id: 'status',
      header: 'Status',
      cell: (item) => <RecordStatusBadge status={item.status} />,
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
      cell: (item) => formatDate(item.updatedAt),
      className: 'whitespace-nowrap',
    },
  ];

  if (canEdit || canDelete) {
    columns.push({
      id: 'actions',
      header: 'Actions',
      className: 'text-right',
      cell: (item) => (
        <RecordActions
          name={item.name}
          editTo={canEdit ? `/items/${item.id}/edit` : undefined}
          onDelete={
            canDelete
              ? () => {
                  onDelete(item);
                }
              : undefined
          }
        />
      ),
    });
  }
  return columns;
}

export function ItemListPage() {
  const { query, update } = useListQuery(itemListQuerySchema);
  const items = useItems(query);
  const [toDelete, setToDelete] = useState<Item | null>(null);
  const deletion = useDeleteItem();
  const columns = useItemColumns(query, update, setToDelete);
  const canCreate = useMasterDataPermissions().canEdit;
  const hasColumnFilters = Boolean(query.status ?? query.category);
  const isFiltered = Boolean(query.search) || hasColumnFilters;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Items"
        description="Goods that can be requested, with their unit of measure and estimated price."
        actions={
          canCreate ? (
            <ButtonLink to="/items/new">
              <Plus aria-hidden className="size-4" />
              Add item
            </ButtonLink>
          ) : (
            <ViewOnlyHint action="add or edit items" allowedRoles={MASTER_DATA_MANAGER_ROLES} />
          )
        }
      />

      <NavigationNotice />

      <div className="flex flex-wrap gap-2">
        <SearchInput
          label="Search name, code or description"
          value={query.search ?? ''}
          onSearch={(search) => {
            update({ search });
          }}
        />
        {hasColumnFilters && (
          <ClearFiltersButton
            onClear={() => {
              update({ category: undefined, status: undefined });
            }}
          />
        )}
      </div>

      <DataTable
        caption="Items"
        columns={columns}
        rowKey={(item) => item.id}
        rows={items.data?.data}
        meta={items.data?.meta}
        isPending={items.isPending}
        error={items.error}
        onRetry={() => void items.refetch()}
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
                title: 'No items match',
                description: 'Try another search or clear the filters.',
              }
            : {
                title: 'No items yet',
                description: 'Items you add appear here.',
                ...(canCreate && {
                  action: <ButtonLink to="/items/new">Add the first item</ButtonLink>,
                }),
              }
        }
      />

      <DeleteRecordDialog
        record={toDelete}
        noun="item"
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
