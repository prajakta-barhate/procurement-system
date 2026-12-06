import {
  type ApprovalInboxQuery,
  type RequisitionDetail,
  type RequisitionInput,
  type RequisitionSummary,
  approvalInboxItemSchema,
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

export function useApproveRequisition() {
  return requisitionApi.useAction('approve');
}

export function useRejectRequisition() {
  return requisitionApi.useAction('reject');
}

/** Requisitions waiting for the current user's approval; refreshed by every action. */
export function useApprovalInbox(query: ApprovalInboxQuery) {
  return requisitionApi.useListAt('/api/approvals/inbox', approvalInboxItemSchema, query);
}
