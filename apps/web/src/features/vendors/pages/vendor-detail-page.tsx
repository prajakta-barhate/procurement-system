import { PAYMENT_TERMS_LABELS, type Vendor } from '@procurement/shared';
import { Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { DetailItem, DetailList } from '@/components/detail-list';
import { NavigationNotice } from '@/components/notice';
import { PageHeader } from '@/components/page-header';
import { ErrorState, LoadingState } from '@/components/page-states';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import { TextAnchor } from '@/components/ui/text-link';
import { formatDate } from '@/lib/format';
import { useDeleteVendor, useVendor } from '../api';
import { useMasterDataPermissions } from '@/hooks/use-master-data-permissions';
import { RecordStatusBadge } from '@/components/record-status-badge';
import { DeleteRecordDialog } from '@/components/delete-record-dialog';
import { useBackLink, useLinkHereState } from '@/lib/navigation-origin';

const DELETE_DESCRIPTION =
  'The vendor disappears from lists and can no longer be used. Past records that mention it are kept.';

const ALL_VENDORS = { to: '/vendors', label: 'All vendors' };

function VendorDetails({ vendor }: { vendor: Vendor }) {
  const { canEdit, canDelete } = useMasterDataPermissions();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const deletion = useDeleteVendor();
  const navigate = useNavigate();
  const back = useBackLink(ALL_VENDORS);
  const hereState = useLinkHereState(`Back to ${vendor.name}`);

  return (
    <div className="space-y-6">
      <PageHeader
        back={back}
        title={vendor.name}
        description={
          <span className="flex items-center gap-2">
            <span className="font-mono">{vendor.code}</span>
            <RecordStatusBadge status={vendor.status} />
          </span>
        }
        actions={
          <>
            {canEdit && (
              <ButtonLink to={`/vendors/${vendor.id}/edit`} state={hereState} variant="outline">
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
        <DetailItem label="Contact person">{vendor.contactPerson}</DetailItem>
        <DetailItem label="Email">
          <TextAnchor href={`mailto:${vendor.email}`}>{vendor.email}</TextAnchor>
        </DetailItem>
        <DetailItem label="Phone">
          <TextAnchor href={`tel:${vendor.phone.replace(/[\s-]/g, '')}`}>{vendor.phone}</TextAnchor>
        </DetailItem>
        <DetailItem label="GSTIN">
          <span className="font-mono">{vendor.gstin}</span>
        </DetailItem>
        <DetailItem label="Payment terms">{PAYMENT_TERMS_LABELS[vendor.paymentTerms]}</DetailItem>
        <DetailItem label="Address">
          <span className="whitespace-pre-line">{vendor.address}</span>
        </DetailItem>
        <DetailItem label="Added">{formatDate(vendor.createdAt)}</DetailItem>
        <DetailItem label="Last updated">{formatDate(vendor.updatedAt)}</DetailItem>
      </DetailList>

      <DeleteRecordDialog
        record={confirmDelete ? vendor : null}
        noun="vendor"
        description={DELETE_DESCRIPTION}
        deletion={deletion}
        onClose={() => {
          setConfirmDelete(false);
        }}
        onDeleted={(deleted) => {
          void navigate('/vendors', { state: { notice: `Vendor ${deleted.code} deleted` } });
        }}
      />
    </div>
  );
}

export function VendorDetailPage() {
  const { id = '' } = useParams();
  const vendor = useVendor(id);
  const back = useBackLink(ALL_VENDORS);

  return (
    <div className="max-w-3xl space-y-4">
      <NavigationNotice />
      {!vendor.data && <PageHeader back={back} title="Vendor" />}
      {vendor.isPending && <LoadingState label="Loading vendor…" />}
      {vendor.isError && (
        <ErrorState
          title="Could not load this vendor"
          error={vendor.error}
          onRetry={() => void vendor.refetch()}
        />
      )}
      {vendor.data && <VendorDetails vendor={vendor.data} />}
    </div>
  );
}
