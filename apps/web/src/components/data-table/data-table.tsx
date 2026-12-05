import type { PageMeta, SortOrder } from '@procurement/shared';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import type { ReactNode } from 'react';
import { EmptyState, ErrorState } from '@/components/page-states';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { Pagination } from './pagination';

export interface Column<T, S extends string> {
  id: string;
  header: string;
  cell: (row: T) => ReactNode;
  /** Server-side sort field; makes the header a sort button. */
  sortField?: S;
  className?: string;
}

interface SortState<S extends string> {
  sortBy: S;
  sortOrder: SortOrder;
  onSort: (sortBy: S, sortOrder: SortOrder) => void;
}

interface DataTableProps<T, S extends string> {
  caption: string;
  columns: Column<T, S>[];
  rowKey: (row: T) => string;
  rows: T[] | undefined;
  meta: PageMeta | undefined;
  isPending: boolean;
  error: Error | null;
  onRetry: () => void;
  sort: SortState<S>;
  onPageChange: (page: number) => void;
  empty: { title: string; description: string; action?: ReactNode };
}

const SKELETON_ROWS = 5;

function SortHeader<S extends string>({
  label,
  field,
  sort,
}: {
  label: string;
  field: S;
  sort: SortState<S>;
}) {
  const active = sort.sortBy === field;
  const nextOrder: SortOrder = active && sort.sortOrder === 'asc' ? 'desc' : 'asc';
  const Icon = !active ? ArrowUpDown : sort.sortOrder === 'asc' ? ArrowUp : ArrowDown;
  return (
    <button
      type="button"
      onClick={() => {
        sort.onSort(field, nextOrder);
      }}
      className="inline-flex items-center gap-1 rounded hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-brand"
    >
      {label}
      <Icon aria-hidden className={cn('size-3.5', !active && 'text-slate-400')} />
    </button>
  );
}

function ariaSort<S extends string>(column: Column<unknown, S>, sort: SortState<S>) {
  if (!column.sortField || column.sortField !== sort.sortBy) return undefined;
  return sort.sortOrder === 'asc' ? 'ascending' : 'descending';
}

export function DataTable<T, S extends string>(props: DataTableProps<T, S>) {
  const { columns, rows, sort } = props;

  if (props.error) {
    return (
      <ErrorState title="Could not load this list" error={props.error} onRetry={props.onRetry} />
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">{props.caption}</caption>
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
            <tr>
              {columns.map((column) => (
                <th
                  key={column.id}
                  scope="col"
                  aria-sort={ariaSort(column as Column<unknown, S>, sort)}
                  className={cn('px-4 py-2.5 font-medium whitespace-nowrap', column.className)}
                >
                  {column.sortField ? (
                    <SortHeader label={column.header} field={column.sortField} sort={sort} />
                  ) : (
                    column.header
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {props.isPending
              ? Array.from({ length: SKELETON_ROWS }, (_, i) => (
                  <tr key={i} aria-hidden>
                    {columns.map((column) => (
                      <td key={column.id} className="px-4 py-3">
                        <Skeleton className="h-4 w-24" />
                      </td>
                    ))}
                  </tr>
                ))
              : rows?.map((row) => (
                  <tr key={props.rowKey(row)} className="hover:bg-slate-50">
                    {columns.map((column) => (
                      <td key={column.id} className={cn('px-4 py-3 align-top', column.className)}>
                        {column.cell(row)}
                      </td>
                    ))}
                  </tr>
                ))}
          </tbody>
        </table>
      </div>
      {props.isPending && (
        <span className="sr-only" role="status">
          Loading…
        </span>
      )}
      {!props.isPending && rows?.length === 0 && <EmptyState {...props.empty} />}
      {props.meta && props.meta.total > 0 && (
        <Pagination meta={props.meta} onPageChange={props.onPageChange} />
      )}
    </div>
  );
}
