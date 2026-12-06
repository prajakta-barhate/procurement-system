import type { PageMeta } from '@procurement/shared';
import type { ReactNode } from 'react';
import { EmptyState, ErrorState } from '@/components/page-states';
import { Card } from '@/components/ui/card';
import { Pagination } from './pagination';
import { type Column, type SortState, Table } from './table';

export type { Column } from './table';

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

/** A server-paginated list: Table plus loading, empty and error states and pagination. */
export function DataTable<T, S extends string>(props: DataTableProps<T, S>) {
  const { rows } = props;

  if (props.error) {
    return (
      <ErrorState title="Could not load this list" error={props.error} onRetry={props.onRetry} />
    );
  }

  return (
    <Card padding="none">
      <Table
        caption={props.caption}
        columns={props.columns}
        rowKey={props.rowKey}
        rows={rows}
        isPending={props.isPending}
        sort={props.sort}
      />
      {props.isPending && (
        <span className="sr-only" role="status">
          Loading…
        </span>
      )}
      {!props.isPending && rows?.length === 0 && <EmptyState {...props.empty} />}
      {props.meta && props.meta.total > 0 && (
        <Pagination meta={props.meta} onPageChange={props.onPageChange} />
      )}
    </Card>
  );
}
