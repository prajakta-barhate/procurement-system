import { MASTER_DATA_MANAGER_ROLES, type VendorInputDraft } from '@procurement/shared';
import { useNavigate } from 'react-router';
import { NoAccess } from '@/components/access';
import { PageHeader } from '@/components/page-header';
import { useCreateVendor } from '../api';
import { useVendorPermissions } from '../components/vendor-permissions';
import { VendorForm } from '../components/vendor-form';

const EMPTY_VENDOR: VendorInputDraft = {
  code: '',
  name: '',
  contactPerson: '',
  email: '',
  phone: '',
  gstin: '',
  address: '',
  paymentTerms: 'NET_30',
  status: 'ACTIVE',
};

export function VendorCreatePage() {
  const { canEdit } = useVendorPermissions();
  const createVendor = useCreateVendor();
  const navigate = useNavigate();

  if (!canEdit)
    return (
      <NoAccess
        action="add vendors"
        allowedRoles={MASTER_DATA_MANAGER_ROLES}
        back={{ to: '/vendors', label: 'Back to vendors' }}
      />
    );

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title="Add vendor" />
      <VendorForm
        defaultValues={EMPTY_VENDOR}
        submitLabel="Add vendor"
        pendingLabel="Adding…"
        cancelTo="/vendors"
        onSubmit={async (values) => {
          const vendor = await createVendor.mutateAsync(values);
          await navigate('/vendors', { state: { notice: `Vendor ${vendor.code} added` } });
        }}
      />
    </div>
  );
}
