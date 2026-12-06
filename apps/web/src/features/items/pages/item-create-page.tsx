import { type ItemInputDraft, MASTER_DATA_MANAGER_ROLES } from '@procurement/shared';
import { useNavigate } from 'react-router';
import { NoAccess } from '@/components/access';
import { PageHeader } from '@/components/page-header';
import { useMasterDataPermissions } from '@/hooks/use-master-data-permissions';
import { useCreateItem } from '../api';
import { ItemForm } from '../components/item-form';

const EMPTY_ITEM: ItemInputDraft = {
  code: '',
  name: '',
  description: '',
  category: 'STATIONERY',
  unitOfMeasure: 'NOS',
  estimatedUnitPrice: '',
  status: 'ACTIVE',
};

export function ItemCreatePage() {
  const { canEdit } = useMasterDataPermissions();
  const createItem = useCreateItem();
  const navigate = useNavigate();

  if (!canEdit) {
    return (
      <NoAccess
        action="add items"
        allowedRoles={MASTER_DATA_MANAGER_ROLES}
        back={{ to: '/items', label: 'Back to items' }}
      />
    );
  }

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title="Add item" back={{ to: '/items', label: 'All items' }} />
      <ItemForm
        defaultValues={EMPTY_ITEM}
        submitLabel="Add item"
        pendingLabel="Adding…"
        cancelTo="/items"
        onSubmit={async (values) => {
          const item = await createItem.mutateAsync(values);
          await navigate(`/items/${item.id}`, { state: { notice: `Item ${item.code} added` } });
        }}
      />
    </div>
  );
}
