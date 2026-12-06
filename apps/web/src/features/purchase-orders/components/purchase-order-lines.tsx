import {
  type PurchaseOrderDetail,
  type PurchaseOrderLine,
  UNIT_OF_MEASURE_LABELS,
} from '@procurement/shared';
import { OriginLink } from '@/components/origin-link';
import { type Column, Table, tableCellClass } from '@/components/data-table/table';
import { mutedTextVariants } from '@/components/ui/variants';
import { formatMoney } from '@/lib/format';

const quantityOf = (quantity: string, line: PurchaseOrderLine) =>
  `${quantity} ${UNIT_OF_MEASURE_LABELS[line.item.unitOfMeasure]}`;

function lineColumns(number: string, { showReceipts }: { showReceipts: boolean }) {
  const columns: Column<PurchaseOrderLine>[] = [
    {
      id: 'item',
      header: 'Item',
      cell: (line) => (
        <span className="flex flex-wrap items-center gap-2">
          <OriginLink
            to={`/items/${line.item.id}`}
            backLabel={`Back to ${number}`}
            variant="subtle"
          >
            {line.item.name}
          </OriginLink>
          <span className={`font-mono ${mutedTextVariants({ size: 'xs' })}`}>{line.item.code}</span>
        </span>
      ),
    },
    {
      id: 'ordered',
      header: 'Ordered',
      cell: (line) => quantityOf(line.quantity, line),
      className: 'whitespace-nowrap tabular-nums',
    },
  ];
  if (showReceipts) {
    columns.push(
      {
        id: 'received',
        header: 'Received',
        cell: (line) => quantityOf(line.receivedQuantity, line),
        className: 'whitespace-nowrap tabular-nums',
      },
      {
        id: 'remaining',
        header: 'Still to come',
        cell: (line) => quantityOf(line.remainingQuantity, line),
        className: 'whitespace-nowrap tabular-nums',
      },
    );
  }
  columns.push(
    {
      id: 'price',
      header: 'Unit price',
      cell: (line) => formatMoney(line.unitPrice),
      className: 'text-right whitespace-nowrap tabular-nums',
    },
    {
      id: 'total',
      header: 'Line total',
      cell: (line) => formatMoney(line.lineTotal),
      className: 'text-right whitespace-nowrap tabular-nums',
    },
  );
  return columns;
}

/** An order's lines with ordered, received and remaining quantities and the total. */
export function PurchaseOrderLines({
  order,
  showReceipts = true,
}: {
  order: PurchaseOrderDetail;
  /** Off for the printed order, which the vendor receives before any delivery. */
  showReceipts?: boolean;
}) {
  const columns = lineColumns(order.number, { showReceipts });
  return (
    <Table
      caption={`Items on ${order.number}`}
      columns={columns}
      rowKey={(line) => line.id}
      rows={order.lines}
      footer={
        <tr>
          <td colSpan={columns.length - 1} className={`${tableCellClass} text-right font-medium`}>
            Total
          </td>
          <td className={`${tableCellClass} text-right font-medium whitespace-nowrap tabular-nums`}>
            {formatMoney(order.totalAmount)}
          </td>
        </tr>
      }
    />
  );
}
