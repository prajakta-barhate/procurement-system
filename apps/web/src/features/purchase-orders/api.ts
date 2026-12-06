import {
  type PurchaseOrderCreateInput,
  type PurchaseOrderDetail,
  type PurchaseOrderSummary,
  purchaseOrderDetailSchema,
  purchaseOrderSummarySchema,
} from '@procurement/shared';
import { useQueryClient } from '@tanstack/react-query';
import { createRecordApi } from '@/lib/record-api';

const purchaseOrderApi = createRecordApi<
  PurchaseOrderDetail,
  PurchaseOrderCreateInput,
  never,
  PurchaseOrderSummary
>('purchase-orders', purchaseOrderDetailSchema, { listSchema: purchaseOrderSummarySchema });

export const usePurchaseOrders = purchaseOrderApi.useList;
export const usePurchaseOrder = purchaseOrderApi.useOne;

/** Creating an order also moves its requisition to PO_CREATED, so requisitions refresh too. */
export function useCreatePurchaseOrder() {
  const create = purchaseOrderApi.useCreate();
  const queryClient = useQueryClient();
  return {
    ...create,
    mutateAsync: async (input: PurchaseOrderCreateInput) => {
      const order = await create.mutateAsync(input);
      await queryClient.invalidateQueries({ queryKey: ['requisitions'] });
      return order;
    },
  };
}

export function useReceivePurchaseOrder() {
  return purchaseOrderApi.useAction('receive');
}

export function useCancelPurchaseOrder() {
  return purchaseOrderApi.useAction('cancel');
}
