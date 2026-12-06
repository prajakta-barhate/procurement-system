import type { SortOrder } from '@procurement/shared';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import type { ReactNode } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

export interface Column<T, S extends string = never> {
  id: string;
  header: string;
  cell: (row: T, index: number) => ReactNode;
  /** Server-side sort field; makes the header a sort button (needs `sort` on the table). */
  sortField?: S;
  /** A control beside the header, e.g. a ColumnFilter. */
  filter?: ReactNode;
  className?: string;
}

export interface SortState<S extends string> {
  sortBy: S;
  sortOrder: SortOrder;
  onSort: (sortBy: S, sortOrder: SortOrder) => void;
}

export interface TableProps<T, S extends string = never> {
  /** Read by screen readers; hidden on screen. */
  caption: string;
  columns: Column<T, S>[];
  rowKey: (row: T) => string;
  rows: readonly T[] | undefined;
  /** Shows skeleton rows instead of `rows`. */
  isPending?: boolean;
  sort?: SortState<S> | undefined;
  /** Extra rows under the body, e.g. a total. */
  footer?: ReactNode;
}

const SKELETON_ROWS = 5;

/** Cell padding shared by body and footer cells, so a footer lines up with its columns. */
export const tableCellClass = 'px-4 py-3 align-top';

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

function ariaSort<S extends string>(field: S | undefined, sort: SortState<S> | undefined) {
  if (!sort || !field || field !== sort.sortBy) return undefined;
  return sort.sortOrder === 'asc' ? 'ascending' : 'descending';
}

/**
 * A plain table: column definitions, optional sortable headers, skeleton rows and a footer.
 * Lists use it through DataTable; use it directly for tables inside a page or form
 * (e.g. requisition lines).
 */
export function Table<T, S extends string = never>({
  caption,
  columns,
  rowKey,
  rows,
  isPending = false,
  sort,
  footer,
}: TableProps<T, S>) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
          <tr>
            {columns.map((column) => (
              <th
                key={column.id}
                scope="col"
                aria-sort={ariaSort(column.sortField, sort)}
                className={cn('px-4 py-2.5 font-medium whitespace-nowrap', column.className)}
              >
                <span className="inline-flex items-center gap-1">
                  {column.sortField && sort ? (
                    <SortHeader label={column.header} field={column.sortField} sort={sort} />
                  ) : (
                    column.header
                  )}
                  {column.filter}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {isPending
            ? Array.from({ length: SKELETON_ROWS }, (_, i) => (
                <tr key={i} aria-hidden>
                  {columns.map((column) => (
                    <td key={column.id} className="px-4 py-3">
                      <Skeleton className="h-4 w-24" />
                    </td>
                  ))}
                </tr>
              ))
            : rows?.map((row, index) => (
                <tr key={rowKey(row)} className="hover:bg-slate-50">
                  {columns.map((column) => (
                    <td key={column.id} className={cn(tableCellClass, column.className)}>
                      {column.cell(row, index)}
                    </td>
                  ))}
                </tr>
              ))}
        </tbody>
        {footer && (
          <tfoot className="border-t border-slate-200 bg-slate-50 font-medium">{footer}</tfoot>
        )}
      </table>
    </div>
  );
}
