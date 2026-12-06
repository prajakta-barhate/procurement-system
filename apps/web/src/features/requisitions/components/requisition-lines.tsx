import {
  type RequisitionDetail,
  type RequisitionLine,
  UNIT_OF_MEASURE_LABELS,
} from '@procurement/shared';
import { type Column, Table, tableCellClass } from '@/components/data-table/table';
import { EmptyState } from '@/components/page-states';
import { RecordStatusBadge } from '@/components/record-status-badge';
import { Card } from '@/components/ui/card';
import { TextLink } from '@/components/ui/text-link';
import { mutedTextVariants } from '@/components/ui/variants';
import { formatMoney } from '@/lib/format';

const COLUMNS: Column<RequisitionLine>[] = [
  {
    id: 'item',
    header: 'Item',
    cell: (line) => (
      <span className="flex flex-wrap items-center gap-2">
        <TextLink to={`/items/${line.item.id}`} variant="subtle">
          {line.item.name}
        </TextLink>
        <span className={`font-mono ${mutedTextVariants({ size: 'xs' })}`}>{line.item.code}</span>
        {line.item.status !== 'ACTIVE' && <RecordStatusBadge status={line.item.status} />}
      </span>
    ),
  },
  {
    id: 'quantity',
    header: 'Quantity',
    cell: (line) => `${line.quantity} ${UNIT_OF_MEASURE_LABELS[line.item.unitOfMeasure]}`,
    className: 'whitespace-nowrap tabular-nums',
  },
  {
    id: 'price',
    header: 'Est. unit price',
    cell: (line) => formatMoney(line.estimatedUnitPrice),
    className: 'text-right whitespace-nowrap tabular-nums',
  },
  {
    id: 'total',
    header: 'Line total',
    cell: (line) => formatMoney(line.lineTotal),
    className: 'text-right whitespace-nowrap tabular-nums',
  },
];

/** A requisition's lines with the server-computed total. */
export function RequisitionLines({
  requisition,
  emptyDescription,
}: {
  requisition: RequisitionDetail;
  emptyDescription: string;
}) {
  return (
    <Card padding="none">
      {requisition.lines.length === 0 ? (
        <EmptyState title="No items yet" description={emptyDescription} />
      ) : (
        <Table
          caption={`Items on ${requisition.number}`}
          columns={COLUMNS}
          rowKey={(line) => line.id}
          rows={requisition.lines}
          footer={
            <tr>
              <td colSpan={3} className={`${tableCellClass} text-right`}>
                Estimated total
              </td>
              <td className={`${tableCellClass} text-right whitespace-nowrap tabular-nums`}>
                {formatMoney(requisition.totalAmount)}
              </td>
            </tr>
          }
        />
      )}
    </Card>
  );
}
