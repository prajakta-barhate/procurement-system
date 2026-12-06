import {
  REQUISITION_CREATOR_ROLES,
  REQUISITION_STATUSES,
  REQUISITION_STATUS_LABELS,
  type RequisitionListQuery,
  type RequisitionSortField,
  type RequisitionSummary,
  hasRole,
  requisitionListQuerySchema,
} from '@procurement/shared';
import { Plus } from 'lucide-react';
import { useMemo } from 'react';
import { OriginLink } from '@/components/origin-link';
import { ViewOnlyHint } from '@/components/access';
import { type Column, DataTable } from '@/components/data-table/data-table';
import { DateRangeFilter } from '@/components/data-table/date-range-filter';
import { ClearFiltersButton } from '@/components/data-table/clear-filters-button';
import { ColumnFilter } from '@/components/data-table/column-filter';
import { SearchInput } from '@/components/data-table/search-input';
import { NavigationNotice } from '@/components/notice';
import { PageHeader } from '@/components/page-header';
import { RequisitionStatusBadge } from '@/components/requisition-status-badge';
import { ButtonLink } from '@/components/ui/button-link';
import { useListQuery } from '@/hooks/use-list-query';
import { useCurrentUser } from '@/lib/current-user-context';
import { formatDate, formatMoney } from '@/lib/format';
import { useRequisitions } from '../api';

interface Choices {
  ids: string[];
  labels: Record<string, string>;
}

/** Choices sorted by label, e.g. departments or people. */
function toChoices(entries: Iterable<readonly [string, string]>): Choices {
  const labels = Object.fromEntries(entries);
  const ids = Object.keys(labels).sort((a, b) => (labels[a] ?? '').localeCompare(labels[b] ?? ''));
  return { ids, labels };
}

/** Departments and requesters from the demo users, for the column filters. */
function useFilterChoices() {
  const { users, currentUser } = useCurrentUser();
  return useMemo(
    () => ({
      departments: toChoices(users.map((user) => [user.department.id, user.department.name])),
      requesters: toChoices(
        users
          .filter((user) => hasRole(user.role, REQUISITION_CREATOR_ROLES))
          .map((user) => [user.id, user.id === currentUser.id ? `${user.name} (you)` : user.name]),
      ),
    }),
    [users, currentUser.id],
  );
}

type Filters = Pick<RequisitionListQuery, 'status' | 'departmentId' | 'requesterId'>;

function useRequisitionColumns(
  filters: Filters,
  onFilter: (changes: Filters) => void,
): Column<RequisitionSummary, RequisitionSortField>[] {
  const { departments, requesters } = useFilterChoices();
  return [
    {
      id: 'number',
      header: 'Number',
      sortField: 'number',
      cell: (pr) => (
        <OriginLink
          backLabel="All requisitions"
          to={`/requisitions/${pr.id}`}
          variant="subtle"
          className="whitespace-nowrap"
        >
          {pr.number}
        </OriginLink>
      ),
    },
    {
      id: 'requester',
      header: 'Requester',
      cell: (pr) => pr.requester.name,
      filter: (
        <ColumnFilter
          label="Requester"
          options={requesters.ids}
          labels={requesters.labels}
          value={filters.requesterId}
          onChange={(requesterId) => {
            onFilter({ requesterId });
          }}
        />
      ),
    },
    {
      id: 'department',
      header: 'Department',
      cell: (pr) => pr.department.name,
      filter: (
        <ColumnFilter
          label="Department"
          options={departments.ids}
          labels={departments.labels}
          value={filters.departmentId}
          onChange={(departmentId) => {
            onFilter({ departmentId });
          }}
        />
      ),
    },
    {
      id: 'requiredBy',
      header: 'Required by',
      sortField: 'requiredBy',
      cell: (pr) => formatDate(pr.requiredBy),
      className: 'whitespace-nowrap',
    },
    {
      id: 'lines',
      header: 'Lines',
      cell: (pr) => pr.lineCount,
      className: 'text-right tabular-nums',
    },
    {
      id: 'total',
      header: 'Est. total',
      sortField: 'totalAmount',
      cell: (pr) => formatMoney(pr.totalAmount),
      className: 'text-right whitespace-nowrap tabular-nums',
    },
    {
      id: 'status',
      header: 'Status',
      cell: (pr) => <RequisitionStatusBadge status={pr.status} />,
      filter: (
        <ColumnFilter
          label="Status"
          options={REQUISITION_STATUSES}
          labels={REQUISITION_STATUS_LABELS}
          value={filters.status}
          onChange={(status) => {
            onFilter({ status });
          }}
        />
      ),
    },
    {
      id: 'created',
      header: 'Raised',
      sortField: 'createdAt',
      cell: (pr) => formatDate(pr.createdAt),
      className: 'whitespace-nowrap',
    },
  ];
}

export function RequisitionListPage() {
  const { query, update } = useListQuery(requisitionListQuerySchema);
  const requisitions = useRequisitions(query);
  const columns = useRequisitionColumns(query, update);
  const canCreate = hasRole(useCurrentUser().currentUser.role, REQUISITION_CREATOR_ROLES);
  const hasColumnFilters = Boolean(query.status ?? query.departmentId ?? query.requesterId);
  const isFiltered = Boolean(query.search ?? query.from ?? query.to) || hasColumnFilters;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Purchase requisitions"
        description="Requests for goods, from draft through approval to purchase order."
        actions={
          canCreate ? (
            <ButtonLink to="/requisitions/new">
              <Plus aria-hidden className="size-4" />
              New requisition
            </ButtonLink>
          ) : (
            <ViewOnlyHint action="raise requisitions" allowedRoles={REQUISITION_CREATOR_ROLES} />
          )
        }
      />

      <NavigationNotice />

      <div className="flex flex-wrap gap-2">
        <SearchInput
          label="Search number, requester or justification"
          value={query.search ?? ''}
          onSearch={(search) => {
            update({ search });
          }}
        />
        <DateRangeFilter label="Raised" from={query.from} to={query.to} onChange={update} />
        {hasColumnFilters && (
          <ClearFiltersButton
            onClear={() => {
              update({ status: undefined, departmentId: undefined, requesterId: undefined });
            }}
          />
        )}
      </div>

      <DataTable
        caption="Purchase requisitions"
        columns={columns}
        rowKey={(pr) => pr.id}
        rows={requisitions.data?.data}
        meta={requisitions.data?.meta}
        isPending={requisitions.isPending}
        error={requisitions.error}
        onRetry={() => void requisitions.refetch()}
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
                title: 'No requisitions match',
                description: 'Try another search or clear the filters.',
              }
            : {
                title: 'No requisitions yet',
                description: 'Requisitions appear here once someone raises one.',
                ...(canCreate && {
                  action: (
                    <ButtonLink to="/requisitions/new">Raise the first requisition</ButtonLink>
                  ),
                }),
              }
        }
      />
    </div>
  );
}
