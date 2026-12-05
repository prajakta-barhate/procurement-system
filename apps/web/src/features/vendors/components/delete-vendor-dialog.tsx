import type { Vendor } from '@procurement/shared';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useDeleteVendor } from '../api';

interface DeleteVendorDialogProps {
  vendor: Vendor | null;
  onClose: () => void;
  onDeleted: (vendor: Vendor) => void;
}

export function DeleteVendorDialog({ vendor, onClose, onDeleted }: DeleteVendorDialogProps) {
  const deleteVendor = useDeleteVendor();

  return (
    <ConfirmDialog
      open={vendor !== null}
      onOpenChange={(open) => {
        if (!open) {
          onClose();
          deleteVendor.reset();
        }
      }}
      title={`Delete ${vendor?.name ?? 'vendor'}?`}
      description="The vendor disappears from lists and can no longer be used. Past records that mention it are kept."
      confirmLabel="Delete vendor"
      pendingLabel="Deleting…"
      isPending={deleteVendor.isPending}
      error={deleteVendor.error?.message}
      onConfirm={() => {
        if (!vendor) return;
        deleteVendor.mutate(vendor, {
          onSuccess: () => {
            onDeleted(vendor);
          },
        });
      }}
    />
  );
}
