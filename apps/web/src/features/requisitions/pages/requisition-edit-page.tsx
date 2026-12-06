import { REQUISITION_STATUS_LABELS, type RequisitionDetail } from '@procurement/shared';
import { useNavigate, useParams } from 'react-router';
import { PageHeader } from '@/components/page-header';
import { ErrorState, LoadingState } from '@/components/page-states';
import { Alert } from '@/components/ui/alert';
import { TextLink } from '@/components/ui/text-link';
import { useRequisition, useUpdateRequisition } from '../api';
import { RequisitionForm } from '../components/requisition-form';

function EditRequisition({ requisition }: { requisition: RequisitionDetail }) {
  const updateRequisition = useUpdateRequisition(requisition.id);
  const navigate = useNavigate();
  const detailsPath = `/requisitions/${requisition.id}`;

  if (!requisition.allowedActions.includes('EDIT')) {
    return (
      <Alert padding="roomy" className="space-y-2">
        <p>
          {requisition.number} is {REQUISITION_STATUS_LABELS[requisition.status].toLowerCase()}.
          Only its requester can change it, and only while it is a draft.
        </p>
        <TextLink to={detailsPath}>Back to {requisition.number}</TextLink>
      </Alert>
    );
  }

  return (
    <RequisitionForm
      requisition={requisition}
      submitLabel="Save changes"
      pendingLabel="Saving…"
      cancelTo={detailsPath}
      onSubmit={async (values) => {
        const saved = await updateRequisition.mutateAsync(values);
        await navigate(`/requisitions/${saved.id}`, {
          state: { notice: `${saved.number} saved` },
        });
      }}
    />
  );
}

export function RequisitionEditPage() {
  const { id = '' } = useParams();
  const requisition = useRequisition(id);

  return (
    <div className="max-w-5xl space-y-6">
      <PageHeader
        title={requisition.data ? `Edit ${requisition.data.number}` : 'Edit requisition'}
        back={{ to: `/requisitions/${id}`, label: 'Back to requisition' }}
      />
      {requisition.isPending && <LoadingState label="Loading requisition…" />}
      {requisition.isError && (
        <ErrorState
          title="Could not load this requisition"
          error={requisition.error}
          onRetry={() => void requisition.refetch()}
        />
      )}
      {requisition.data && (
        <EditRequisition key={requisition.data.id} requisition={requisition.data} />
      )}
    </div>
  );
}
