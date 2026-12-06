import { type PurchaseOrderDetail, purchaseOrderCancelSchema } from '@procurement/shared';
import { useState } from 'react';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { FormField } from '@/components/ui/form-field';
import { Textarea } from '@/components/ui/input';
import { useCancelPurchaseOrder } from '../api';

interface CancelOrderDialogProps {
  order: PurchaseOrderDetail;
  open: boolean;
  onClose: () => void;
  onCancelled: (updated: PurchaseOrderDetail) => void;
}

/** Cancels an order before anything arrives; the reason is kept on the order. */
export function CancelOrderDialog({ order, open, onClose, onCancelled }: CancelOrderDialogProps) {
  const cancel = useCancelPurchaseOrder();
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState<string>();

  const close = () => {
    onClose();
    setReason('');
    setReasonError(undefined);
    cancel.reset();
  };

  const confirm = () => {
    const parsed = purchaseOrderCancelSchema.safeParse({ reason });
    if (!parsed.success) {
      setReasonError(parsed.error.issues[0]?.message);
      return;
    }
    cancel.mutate(
      { id: order.id, body: parsed.data },
      {
        onSuccess: (updated) => {
          close();
          onCancelled(updated);
        },
      },
    );
  };

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) close();
      }}
      title={`Cancel ${order.number}?`}
      description={`Tell ${order.vendor.name} separately. The order is closed for good, and ${order.requisition.number} goes back to approved so it can be ordered again.`}
      confirmLabel="Cancel order"
      cancelLabel="Keep it"
      pendingLabel="Cancelling…"
      isPending={cancel.isPending}
      error={cancel.error?.message}
      onConfirm={confirm}
    >
      <FormField id="cancel-reason" label="Reason for cancelling" error={reasonError}>
        <Textarea
          id="cancel-reason"
          rows={3}
          value={reason}
          aria-invalid={reasonError !== undefined}
          aria-describedby={reasonError ? 'cancel-reason-error' : undefined}
          onChange={(event) => {
            setReason(event.target.value);
            setReasonError(undefined);
          }}
        />
      </FormField>
    </ConfirmDialog>
  );
}
