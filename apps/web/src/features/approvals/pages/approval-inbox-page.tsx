import {
  APPROVER_ROLES,
  type ApprovalInboxItem,
  type ApprovalInboxQuery,
  type ApprovalInboxSortField,
  type RequisitionStatus,
  approvalInboxQuerySchema,
  approvalStepsFor,
  hasRole,
} from '@procurement/shared';
import { Check, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { NoAccess } from '@/components/access';
import { ClearFiltersButton } from '@/components/data-table/clear-filters-button';
import { ColumnFilter } from '@/components/data-table/column-filter';
import { type Column, DataTable } from '@/components/data-table/data-table';
import { SearchInput } from '@/components/data-table/search-input';
import { NavigationNotice } from '@/components/notice';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { TextLink } from '@/components/ui/text-link';
import { useListQuery } from '@/hooks/use-list-query';
import { useShowNotice } from '@/hooks/use-show-notice';
import { useCurrentUser } from '@/lib/current-user-context';
import { formatDate, formatMoney } from '@/lib/format';
import { useApprovalInbox } from '@/features/requisitions/api';
import { type Decision, DecisionDialog } from '../components/decision-dialog';

const STEP_LABELS: Partial<Record<RequisitionStatus, string>> = {
  SUBMITTED: 'Manager approval',
  MANAGER_APPROVED: 'Finance approval',
};

function waited(days: number): string {
  if (days === 0) return 'Today';
  return days === 1 ? '1 day' : `${String(days)} days`;
}

/** What the inbox holds for this user, and the filters worth offering them. */
function useInboxScope() {
  const { currentUser, users } = useCurrentUser();
  return useMemo(() => {
    const steps = approvalStepsFor({
      role: currentUser.role,
      departmentId: currentUser.department.id,
    });
    const departments = new Map(users.map((user) => [user.department.id, user.department.name]));
    return {
      steps: steps.map((step) => step.status),
      // Managers only see their own department, so a department filter would be pointless.
      allDepartments: steps.some((step) => step.departmentId === undefined),
      departmentIds: [...departments.keys()].sort((a, b) =>
        (departments.get(a) ?? '').localeCompare(departments.get(b) ?? ''),
      ),
      departmentLabels: Object.fromEntries(departments),
      description: steps.every((step) => step.departmentId)
        ? `Requisitions from ${currentUser.department.name} waiting for your approval, oldest first.`
        : 'Requisitions waiting for your approval, oldest first. Your own are not listed: someone else approves them.',
    };
  }, [currentUser, users]);
}

type Filters = Pick<ApprovalInboxQuery, 'status' | 'departmentId'>;

function useInboxColumns(
  filters: Filters,
  onFilter: (changes: Filters) => void,
  onDecide: (row: ApprovalInboxItem, decision: Decision) => void,
): Column<ApprovalInboxItem, ApprovalInboxSortField>[] {
  const scope = useInboxScope();
  return [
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
    {
      id: 'department',
      header: 'Department',
      cell: (pr) => pr.department.name,
      ...(scope.allDepartments && {
        filter: (
          <ColumnFilter
            label="Department"
            options={scope.departmentIds}
            labels={scope.departmentLabels}
            value={filters.departmentId}
            onChange={(departmentId) => {
              onFilter({ departmentId });
            }}
          />
        ),
      }),
    },
    {
      id: 'step',
      header: 'Step',
      cell: (pr) => STEP_LABELS[pr.status] ?? '—',
      className: 'whitespace-nowrap',
      ...(scope.steps.length > 1 && {
        filter: (
          <ColumnFilter
            label="Step"
            options={scope.steps}
            labels={STEP_LABELS as Record<RequisitionStatus, string>}
            value={filters.status}
            onChange={(status) => {
              onFilter({ status });
            }}
          />
        ),
      }),
    },
    {
      id: 'total',
      header: 'Est. total',
      sortField: 'totalAmount',
      cell: (pr) => formatMoney(pr.totalAmount),
      className: 'text-right whitespace-nowrap tabular-nums',
    },
    {
      id: 'requiredBy',
      header: 'Required by',
      sortField: 'requiredBy',
      cell: (pr) => formatDate(pr.requiredBy),
      className: 'whitespace-nowrap',
    },
    {
      id: 'waiting',
      header: 'Waiting',
      sortField: 'statusChangedAt',
      cell: (pr) => waited(pr.ageDays),
      className: 'whitespace-nowrap',
    },
    {
      id: 'actions',
      header: 'Decide',
      className: 'text-right',
      cell: (pr) => (
        <span className="inline-flex gap-1">
          <Button
            size="sm"
            aria-label={`Approve ${pr.number}`}
            onClick={() => {
              onDecide(pr, 'APPROVE');
            }}
          >
            <Check aria-hidden className="size-4" />
            Approve
          </Button>
          <Button
            size="sm"
            variant="danger-outline"
            aria-label={`Reject ${pr.number}`}
            onClick={() => {
              onDecide(pr, 'REJECT');
            }}
          >
            <X aria-hidden className="size-4" />
            Reject
          </Button>
        </span>
      ),
    },
  ];
}

function ApprovalInbox() {
  const { query, update } = useListQuery(approvalInboxQuerySchema);
  const inbox = useApprovalInbox(query);
  const scope = useInboxScope();
  const showNotice = useShowNotice();
  const [pending, setPending] = useState<{ row: ApprovalInboxItem; decision: Decision } | null>(
    null,
  );
  const columns = useInboxColumns(query, update, (row, decision) => {
    setPending({ row, decision });
  });
  const hasColumnFilters = Boolean(query.status ?? query.departmentId);
  const isFiltered = Boolean(query.search) || hasColumnFilters;

  return (
    <div className="space-y-4">
      <PageHeader title="Approvals" description={scope.description} />

      <NavigationNotice />

      <div className="flex flex-wrap gap-2">
        <SearchInput
          label="Search number, requester or justification"
          value={query.search ?? ''}
          onSearch={(search) => {
            update({ search });
          }}
        />
        {hasColumnFilters && (
          <ClearFiltersButton
            onClear={() => {
              update({ status: undefined, departmentId: undefined });
            }}
          />
        )}
      </div>

      <DataTable
        caption="Requisitions waiting for your approval"
        columns={columns}
        rowKey={(pr) => pr.id}
        rows={inbox.data?.data}
        meta={inbox.data?.meta}
        isPending={inbox.isPending}
        error={inbox.error}
        onRetry={() => void inbox.refetch()}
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
            ? { title: 'Nothing matches', description: 'Try another search or clear the filters.' }
            : {
                title: 'Nothing waiting for you',
                description: 'Requisitions appear here when they reach your approval step.',
              }
        }
      />

      {pending && (
        <DecisionDialog
          requisition={pending.row}
          decision={pending.decision}
          onClose={() => {
            setPending(null);
          }}
          onDecided={(updated, decision) => {
            showNotice(
              decision === 'REJECT'
                ? `${updated.number} rejected and returned to ${updated.requester.name}`
                : updated.status === 'MANAGER_APPROVED'
                  ? `${updated.number} approved; it now goes to finance`
                  : `${updated.number} approved`,
            );
          }}
        />
      )}
    </div>
  );
}

export function ApprovalInboxPage() {
  const { role } = useCurrentUser().currentUser;
  if (!hasRole(role, APPROVER_ROLES)) {
    return (
      <NoAccess
        action="approve requisitions"
        allowedRoles={APPROVER_ROLES}
        back={{ to: '/requisitions', label: 'Go to requisitions' }}
      />
    );
  }
  return <ApprovalInbox />;
}
