import { VENDOR_MANAGER_ROLES, type VendorInputDraft, hasRole } from '@procurement/shared';
import { useNavigate } from 'react-router';
import { useCurrentUser } from '@/lib/current-user-context';
import { useCreateVendor } from '../api';
import { NoAccess } from '../components/no-access';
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
  const { role } = useCurrentUser().currentUser;
  const createVendor = useCreateVendor();
  const navigate = useNavigate();

  if (!hasRole(role, VENDOR_MANAGER_ROLES)) return <NoAccess action="add vendors" />;

  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Add vendor</h1>
      <VendorForm
        defaultValues={EMPTY_VENDOR}
        submitLabel="Add vendor"
        pendingLabel="Adding…"
        onSubmit={async (values) => {
          const vendor = await createVendor.mutateAsync(values);
          await navigate('/vendors', { state: { notice: `Vendor ${vendor.code} added` } });
        }}
      />
    </div>
  );
}
