import { PAYMENT_TERMS_LABELS, type Vendor } from '@procurement/shared';
import { ArrowLeft, Pencil, Trash2 } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { NavigationNotice } from '@/components/notice';
import { ErrorState, LoadingState } from '@/components/page-states';
import { Button } from '@/components/ui/button';
import { formatDate } from '@/lib/format';
import { useVendor } from '../api';
import { DeleteVendorDialog } from '../components/delete-vendor-dialog';
import { useVendorPermissions } from '../components/vendor-permissions';
import { VendorStatusBadge } from '../components/vendor-status-badge';

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-1">
      <dt className="text-sm text-slate-500">{label}</dt>
      <dd className="break-words">{children}</dd>
    </div>
  );
}

function VendorDetails({ vendor }: { vendor: Vendor }) {
  const { canEdit, canDelete } = useVendorPermissions();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const navigate = useNavigate();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="font-mono text-sm text-slate-500">{vendor.code}</p>
          <h1 className="text-2xl font-semibold tracking-tight">{vendor.name}</h1>
          <VendorStatusBadge status={vendor.status} />
        </div>
        {(canEdit || canDelete) && (
          <div className="flex gap-2">
            {canEdit && (
              <Link
                to={`/vendors/${vendor.id}/edit`}
                className="inline-flex h-10 items-center gap-2 rounded-md border border-slate-300 bg-white px-4 text-sm font-medium hover:bg-slate-100"
              >
                <Pencil aria-hidden className="size-4" />
                Edit
              </Link>
            )}
            {canDelete && (
              <Button
                variant="outline"
                className="text-red-700"
                onClick={() => {
                  setConfirmDelete(true);
                }}
              >
                <Trash2 aria-hidden className="size-4" />
                Delete
              </Button>
            )}
          </div>
        )}
      </div>

      <dl className="grid gap-5 rounded-lg border border-slate-200 bg-white p-5 sm:grid-cols-2">
        <Detail label="Contact person">{vendor.contactPerson}</Detail>
        <Detail label="Email">
          <a href={`mailto:${vendor.email}`} className="text-brand underline underline-offset-4">
            {vendor.email}
          </a>
        </Detail>
        <Detail label="Phone">
          <a
            href={`tel:${vendor.phone.replace(/[\s-]/g, '')}`}
            className="text-brand underline underline-offset-4"
          >
            {vendor.phone}
          </a>
        </Detail>
        <Detail label="GSTIN">
          <span className="font-mono">{vendor.gstin}</span>
        </Detail>
        <Detail label="Payment terms">{PAYMENT_TERMS_LABELS[vendor.paymentTerms]}</Detail>
        <Detail label="Address">
          <span className="whitespace-pre-line">{vendor.address}</span>
        </Detail>
        <Detail label="Added">{formatDate(vendor.createdAt)}</Detail>
        <Detail label="Last updated">{formatDate(vendor.updatedAt)}</Detail>
      </dl>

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
      <Link
        to="/vendors"
        className="inline-flex items-center gap-1 text-sm text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft aria-hidden className="size-4" />
        All vendors
      </Link>
      <NavigationNotice />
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
