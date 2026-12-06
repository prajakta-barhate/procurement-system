import { REQUISITION_CREATOR_ROLES, hasRole } from '@procurement/shared';
import { useNavigate } from 'react-router';
import { NoAccess } from '@/components/access';
import { PageHeader } from '@/components/page-header';
import { useCurrentUser } from '@/lib/current-user-context';
import { useCreateRequisition } from '../api';
import { RequisitionForm } from '../components/requisition-form';

export function RequisitionCreatePage() {
  const { currentUser } = useCurrentUser();
  const createRequisition = useCreateRequisition();
  const navigate = useNavigate();

  if (!hasRole(currentUser.role, REQUISITION_CREATOR_ROLES)) {
    return (
      <NoAccess
        action="raise requisitions"
        allowedRoles={REQUISITION_CREATOR_ROLES}
        back={{ to: '/requisitions', label: 'Back to requisitions' }}
      />
    );
  }

  return (
    <div className="max-w-5xl space-y-6">
      <PageHeader
        title="New requisition"
        description={`Saved as a draft for ${currentUser.department.name}. Submit it for approval from its page when it is ready.`}
        back={{ to: '/requisitions', label: 'All requisitions' }}
      />
      <RequisitionForm
        submitLabel="Save draft"
        pendingLabel="Saving…"
        cancelTo="/requisitions"
        onSubmit={async (values) => {
          const saved = await createRequisition.mutateAsync(values);
          await navigate(`/requisitions/${saved.id}`, {
            state: { notice: `${saved.number} saved as a draft` },
          });
        }}
      />
    </div>
  );
}
