import {
  type RequisitionDetail,
  type RequisitionInput,
  type RequisitionSummary,
  requisitionDetailSchema,
  requisitionSummarySchema,
} from '@procurement/shared';
import { createRecordApi } from '@/lib/record-api';

const requisitionApi = createRecordApi<
  RequisitionDetail,
  RequisitionInput,
  RequisitionInput,
  RequisitionSummary
>('requisitions', requisitionDetailSchema, { listSchema: requisitionSummarySchema });

export const useRequisitions = requisitionApi.useList;
export const useRequisition = requisitionApi.useOne;
export const useCreateRequisition = requisitionApi.useCreate;
export const useUpdateRequisition = requisitionApi.useUpdate;

export function useSubmitRequisition() {
  return requisitionApi.useAction('submit');
}

export function useCancelRequisition() {
  return requisitionApi.useAction('cancel');
}
