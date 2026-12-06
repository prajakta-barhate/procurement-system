import {
  ITEM_CATEGORY_LABELS,
  type Item,
  UNIT_OF_MEASURE_LABELS,
  describeQuantityRule,
} from '@procurement/shared';
import { Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { DeleteRecordDialog } from '@/components/delete-record-dialog';
import { DetailItem, DetailList } from '@/components/detail-list';
import { NavigationNotice } from '@/components/notice';
import { PageHeader } from '@/components/page-header';
import { ErrorState, LoadingState } from '@/components/page-states';
import { RecordStatusBadge } from '@/components/record-status-badge';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import { useMasterDataPermissions } from '@/hooks/use-master-data-permissions';
import { formatDate, formatMoney } from '@/lib/format';
import { useDeleteItem, useItem } from '../api';
import { useBackLink, useLinkHereState } from '@/lib/navigation-origin';

const ALL_ITEMS = { to: '/items', label: 'All items' };
const DELETE_DESCRIPTION =
  'The item disappears from lists and can no longer be requested. Past requisitions and orders keep it.';

function ItemDetails({ item }: { item: Item }) {
  const { canEdit, canDelete } = useMasterDataPermissions();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const deletion = useDeleteItem();
  const navigate = useNavigate();
  const back = useBackLink(ALL_ITEMS);
  const hereState = useLinkHereState(`Back to ${item.name}`);

  return (
    <div className="space-y-6">
      <PageHeader
        back={back}
        title={item.name}
        description={
          <span className="flex items-center gap-2">
            <span className="font-mono">{item.code}</span>
            <RecordStatusBadge status={item.status} />
          </span>
        }
        actions={
          <>
            {canEdit && (
              <ButtonLink to={`/items/${item.id}/edit`} state={hereState} variant="outline">
                <Pencil aria-hidden className="size-4" />
                Edit
              </ButtonLink>
            )}
            {canDelete && (
              <Button
                variant="danger-outline"
                onClick={() => {
                  setConfirmDelete(true);
                }}
              >
                <Trash2 aria-hidden className="size-4" />
                Delete
              </Button>
            )}
          </>
        }
      />

      <DetailList>
        <DetailItem label="Category">{ITEM_CATEGORY_LABELS[item.category]}</DetailItem>
        <DetailItem label="Unit of measure">
          {UNIT_OF_MEASURE_LABELS[item.unitOfMeasure]}
        </DetailItem>
        <DetailItem label="Estimated unit price">{formatMoney(item.estimatedUnitPrice)}</DetailItem>
        <DetailItem label="Quantities">{describeQuantityRule(item.unitOfMeasure)}</DetailItem>
        <DetailItem label="Description">
          <span className="whitespace-pre-line">{item.description || '—'}</span>
        </DetailItem>
        <DetailItem label="Added">{formatDate(item.createdAt)}</DetailItem>
        <DetailItem label="Last updated">{formatDate(item.updatedAt)}</DetailItem>
      </DetailList>

      <DeleteRecordDialog
        record={confirmDelete ? item : null}
        noun="item"
        description={DELETE_DESCRIPTION}
        deletion={deletion}
        onClose={() => {
          setConfirmDelete(false);
        }}
        onDeleted={(deleted) => {
          void navigate('/items', { state: { notice: `Item ${deleted.code} deleted` } });
        }}
      />
    </div>
  );
}

export function ItemDetailPage() {
  const { id = '' } = useParams();
  const item = useItem(id);
  const back = useBackLink(ALL_ITEMS);

  return (
    <div className="max-w-3xl space-y-4">
      <NavigationNotice />
      {!item.data && <PageHeader back={back} title="Item" />}
      {item.isPending && <LoadingState label="Loading item…" />}
      {item.isError && (
        <ErrorState
          title="Could not load this item"
          error={item.error}
          onRetry={() => void item.refetch()}
        />
      )}
      {item.data && <ItemDetails item={item.data} />}
    </div>
  );
}
