import {
  type PurchaseOrderDetail,
  UNIT_OF_MEASURE_LABELS,
  purchaseOrderReceiveSchema,
} from '@procurement/shared';
import { useState } from 'react';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { ApiError } from '@/lib/api-client';
import { useReceivePurchaseOrder } from '../api';

interface ReceiveDialogProps {
  order: PurchaseOrderDetail;
  open: boolean;
  onClose: () => void;
  onReceived: (updated: PurchaseOrderDetail) => void;
}

const isZero = (value: string) => /^0*(\.0*)?$/.test(value.trim());

/** Records goods that arrived: one quantity per line still to come, prefilled with all of it. */
export function ReceiveDialog({ order, open, onClose, onReceived }: ReceiveDialogProps) {
  const pending = order.lines.filter((line) => !isZero(line.remainingQuantity));
  const [quantities, setQuantities] = useState<Record<string, string>>(() =>
    Object.fromEntries(pending.map((line) => [line.id, line.remainingQuantity])),
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string>();
  const receive = useReceivePurchaseOrder();

  const confirm = () => {
    const lines = pending
      .map((line) => ({ lineId: line.id, quantity: (quantities[line.id] ?? '').trim() }))
      .filter((line) => line.quantity !== '' && !isZero(line.quantity));
    const parsed = purchaseOrderReceiveSchema.safeParse({ lines });
    if (!parsed.success) {
      const byLine: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const [, index] = issue.path;
        const line = typeof index === 'number' ? lines[index] : undefined;
        if (line) byLine[line.lineId] = issue.message;
      }
      setErrors(byLine);
      setFormError(Object.keys(byLine).length > 0 ? undefined : parsed.error.issues[0]?.message);
      return;
    }
    setErrors({});
    setFormError(undefined);
    receive.mutate(
      { id: order.id, body: parsed.data },
      {
        onSuccess: (updated) => {
          onClose();
          onReceived(updated);
        },
        onError: (error) => {
          if (!(error instanceof ApiError)) return;
          // The API names fields by position in what was sent: lines.<i>.quantity.
          const byLine: Record<string, string> = {};
          for (const [field, message] of Object.entries(error.fieldErrors)) {
            const index = Number(/^lines\.(\d+)\./.exec(field)?.[1]);
            const line = lines[index];
            if (line) byLine[line.lineId] = message;
          }
          setErrors(byLine);
        },
      },
    );
  };

  // Field errors show on their line; anything else (e.g. 409) above the buttons.
  const hasLineErrors = Object.keys(errors).length > 0;
  const serverMessage = receive.error && !hasLineErrors ? receive.error.message : undefined;

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          onClose();
          receive.reset();
        }
      }}
      title={`Receive goods for ${order.number}`}
      description="Enter what arrived. Leave a line at 0 if nothing came for it."
      confirmLabel="Record receipt"
      confirmVariant="default"
      pendingLabel="Saving…"
      isPending={receive.isPending}
      error={formError ?? serverMessage}
      onConfirm={confirm}
    >
      <div className="max-h-80 space-y-3 overflow-y-auto">
        {pending.map((line) => {
          const id = `receive-${line.id}`;
          const unit = UNIT_OF_MEASURE_LABELS[line.item.unitOfMeasure];
          return (
            <FormField
              key={line.id}
              id={id}
              label={line.item.name}
              hint={`${line.remainingQuantity} ${unit} still to come`}
              error={errors[line.id]}
            >
              <Input
                id={id}
                aria-invalid={Boolean(errors[line.id])}
                aria-describedby={errors[line.id] ? `${id}-error` : `${id}-hint`}
                inputMode="decimal"
                autoComplete="off"
                value={quantities[line.id] ?? ''}
                onChange={(event) => {
                  setQuantities((current) => ({ ...current, [line.id]: event.target.value }));
                }}
              />
            </FormField>
          );
        })}
      </div>
    </ConfirmDialog>
  );
}
