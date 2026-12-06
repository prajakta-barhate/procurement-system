import {
  REQUISITION_CREATOR_ROLES,
  REQUISITION_STATUSES,
  REQUISITION_STATUS_LABELS,
  type RequisitionSortField,
  type RequisitionSummary,
  hasRole,
  requisitionListQuerySchema,
} from '@procurement/shared';
import { Plus } from 'lucide-react';
import { useMemo } from 'react';
import { ViewOnlyHint } from '@/components/access';
import { type Column, DataTable } from '@/components/data-table/data-table';
import { DateRangeFilter } from '@/components/data-table/date-range-filter';
import { FilterSelect } from '@/components/data-table/filter-select';
import { SearchInput } from '@/components/data-table/search-input';
import { NavigationNotice } from '@/components/notice';
import { PageHeader } from '@/components/page-header';
import { RequisitionStatusBadge } from '@/components/requisition-status-badge';
import { ButtonLink } from '@/components/ui/button-link';
import { TextLink } from '@/components/ui/text-link';
import { useListQuery } from '@/hooks/use-list-query';
import { useCurrentUser } from '@/lib/current-user-context';
import { formatDate, formatMoney } from '@/lib/format';
import { useRequisitions } from '../api';

const COLUMNS: Column<RequisitionSummary, RequisitionSortField>[] = [
  {
    id: 'number',
    header: 'Number',
    sortField: 'number',
    cell: (pr) => (
      <TextLink to={`/requisitions/${pr.id}`} variant="subtle" className="whitespace-nowrap">
        {pr.number}
      </TextLink>
    ),
  },
  { id: 'requester', header: 'Requester', cell: (pr) => pr.requester.name },
  { id: 'department', header: 'Department', cell: (pr) => pr.department.name },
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
  { id: 'status', header: 'Status', cell: (pr) => <RequisitionStatusBadge status={pr.status} /> },
  {
    id: 'created',
    header: 'Raised',
    sortField: 'createdAt',
    cell: (pr) => formatDate(pr.createdAt),
    className: 'whitespace-nowrap',
  },
];

const RAISED_BY_OPTIONS = ['true'] as const;
const RAISED_BY_LABELS = { true: 'Raised by me' };

/** Departments of the demo users, for the department filter. */
function useDepartments() {
  const { users } = useCurrentUser();
  return useMemo(() => {
    const names = new Map(users.map((user) => [user.department.id, user.department.name]));
    const ids = [...names.keys()].sort((a, b) =>
      (names.get(a) ?? '').localeCompare(names.get(b) ?? ''),
    );
    return { ids, labels: Object.fromEntries(names) };
  }, [users]);
}

export function RequisitionListPage() {
  const { query, update } = useListQuery(requisitionListQuerySchema);
  const requisitions = useRequisitions(query);
  const departments = useDepartments();
  const canCreate = hasRole(useCurrentUser().currentUser.role, REQUISITION_CREATOR_ROLES);
  const isFiltered = Boolean(
    query.search ?? query.status ?? query.departmentId ?? query.mine ?? query.from ?? query.to,
  );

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
        <FilterSelect
          label="Status"
          allLabel="All statuses"
          options={REQUISITION_STATUSES}
          labels={REQUISITION_STATUS_LABELS}
          value={query.status}
          onChange={(status) => {
            update({ status });
          }}
        />
        <FilterSelect
          label="Department"
          allLabel="All departments"
          options={departments.ids}
          labels={departments.labels}
          value={query.departmentId}
          onChange={(departmentId) => {
            update({ departmentId });
          }}
        />
        <FilterSelect
          label="Raised by"
          allLabel="Raised by anyone"
          options={RAISED_BY_OPTIONS}
          labels={RAISED_BY_LABELS}
          value={query.mine}
          onChange={(mine) => {
            update({ mine });
          }}
        />
        <DateRangeFilter label="Raised" from={query.from} to={query.to} onChange={update} />
      </div>

      <DataTable
        caption="Purchase requisitions"
        columns={COLUMNS}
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
