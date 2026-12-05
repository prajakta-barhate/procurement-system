import type { Vendor } from '@procurement/shared';
import { useNavigate, useParams } from 'react-router';
import { ErrorState, LoadingState } from '@/components/page-states';
import { useUpdateVendor, useVendor } from '../api';
import { NoAccess } from '../components/no-access';
import { useVendorPermissions } from '../components/vendor-permissions';
import { VendorForm } from '../components/vendor-form';

function EditVendor({ vendor }: { vendor: Vendor }) {
  const updateVendor = useUpdateVendor(vendor.id);
  const navigate = useNavigate();
  const { id: _id, createdAt: _createdAt, updatedAt: _updatedAt, ...defaultValues } = vendor;

  return (
    <VendorForm
      defaultValues={defaultValues}
      submitLabel="Save changes"
      pendingLabel="Saving…"
      cancelTo={`/vendors/${vendor.id}`}
      onSubmit={async (values) => {
        const saved = await updateVendor.mutateAsync(values);
        await navigate(`/vendors/${saved.id}`, { state: { notice: `Vendor ${saved.code} saved` } });
      }}
    />
  );
}

export function VendorEditPage() {
  const { id = '' } = useParams();
  const { canEdit } = useVendorPermissions();
  const vendor = useVendor(id);

  if (!canEdit) return <NoAccess action="edit vendors" />;

  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Edit vendor</h1>
      {vendor.isPending && <LoadingState label="Loading vendor…" />}
      {vendor.isError && (
        <ErrorState
          title="Could not load this vendor"
          error={vendor.error}
          onRetry={() => void vendor.refetch()}
        />
      )}
      {vendor.data && <EditVendor key={vendor.data.id} vendor={vendor.data} />}
    </div>
  );
}
