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
import { useVendor } from '../api';
import { DeleteVendorDialog } from '../components/delete-vendor-dialog';
import { useVendorPermissions } from '../components/vendor-permissions';
import { VendorStatusBadge } from '../components/vendor-status-badge';

function VendorDetails({ vendor }: { vendor: Vendor }) {
  const { canEdit, canDelete } = useVendorPermissions();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const navigate = useNavigate();

  return (
    <div className="space-y-6">
      <PageHeader
        back={{ to: '/vendors', label: 'All vendors' }}
        title={vendor.name}
        description={
          <span className="flex items-center gap-2">
            <span className="font-mono">{vendor.code}</span>
            <VendorStatusBadge status={vendor.status} />
          </span>
        }
        actions={
          <>
            {canEdit && (
              <ButtonLink to={`/vendors/${vendor.id}/edit`} variant="outline">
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

      <DeleteVendorDialog
        vendor={confirmDelete ? vendor : null}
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

  return (
    <div className="max-w-3xl space-y-4">
      <NavigationNotice />
      {!vendor.data && (
        <PageHeader back={{ to: '/vendors', label: 'All vendors' }} title="Vendor" />
      )}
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
