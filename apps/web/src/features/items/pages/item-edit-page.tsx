import { type Item, MASTER_DATA_MANAGER_ROLES } from '@procurement/shared';
import { useNavigate, useParams } from 'react-router';
import { NoAccess } from '@/components/access';
import { PageHeader } from '@/components/page-header';
import { ErrorState, LoadingState } from '@/components/page-states';
import { useReturnState } from '@/lib/navigation-origin';
import { useMasterDataPermissions } from '@/hooks/use-master-data-permissions';
import { useItem, useUpdateItem } from '../api';
import { ItemForm } from '../components/item-form';

function EditItem({ item }: { item: Item }) {
  const updateItem = useUpdateItem(item.id);
  const navigate = useNavigate();
  const detailPath = `/items/${item.id}`;
  const detailState = useReturnState(detailPath);
  const { id: _id, createdAt: _createdAt, updatedAt: _updatedAt, ...defaultValues } = item;

  return (
    <ItemForm
      defaultValues={defaultValues}
      submitLabel="Save changes"
      pendingLabel="Saving…"
      cancelTo={detailPath}
      onSubmit={async (values) => {
        const saved = await updateItem.mutateAsync(values);
        await navigate(detailPath, {
          state: { ...detailState, notice: `Item ${saved.code} saved` },
        });
      }}
    />
  );
}

export function ItemEditPage() {
  const { id = '' } = useParams();
  const { canEdit } = useMasterDataPermissions();
  const item = useItem(id);
  const detailPath = `/items/${id}`;
  const detailState = useReturnState(detailPath);

  if (!canEdit) {
    return (
      <NoAccess
        action="edit items"
        allowedRoles={MASTER_DATA_MANAGER_ROLES}
        back={{ to: '/items', label: 'Back to items' }}
      />
    );
  }

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        title="Edit item"
        back={{ to: detailPath, label: 'Back to item', state: detailState }}
      />
      {item.isPending && <LoadingState label="Loading item…" />}
      {item.isError && (
        <ErrorState
          title="Could not load this item"
          error={item.error}
          onRetry={() => void item.refetch()}
        />
      )}
      {item.data && <EditItem key={item.data.id} item={item.data} />}
    </div>
  );
}
