import { z } from 'zod';

export const ROLES = [
  'REQUESTER',
  'APPROVER_MANAGER',
  'APPROVER_FINANCE',
  'PURCHASE_OFFICER',
  'ADMIN',
] as const;

export const roleSchema = z.enum(ROLES);
export type Role = z.infer<typeof roleSchema>;

export const ROLE_LABELS: Record<Role, string> = {
  REQUESTER: 'Requester',
  APPROVER_MANAGER: 'Manager',
  APPROVER_FINANCE: 'Finance',
  PURCHASE_OFFICER: 'Purchase officer',
  ADMIN: 'Admin',
};

export const RECORD_STATUSES = ['ACTIVE', 'INACTIVE'] as const;
export const recordStatusSchema = z.enum(RECORD_STATUSES);
export type RecordStatus = z.infer<typeof recordStatusSchema>;

export const RECORD_STATUS_LABELS: Record<RecordStatus, string> = {
  ACTIVE: 'Active',
  INACTIVE: 'Inactive',
};

export const PAYMENT_TERMS = ['ADVANCE', 'NET_15', 'NET_30', 'NET_45', 'NET_60'] as const;
export const paymentTermsSchema = z.enum(PAYMENT_TERMS);
export type PaymentTerms = z.infer<typeof paymentTermsSchema>;

export const PAYMENT_TERMS_LABELS: Record<PaymentTerms, string> = {
  ADVANCE: 'Advance',
  NET_15: 'Net 15 days',
  NET_30: 'Net 30 days',
  NET_45: 'Net 45 days',
  NET_60: 'Net 60 days',
};

export const UNITS_OF_MEASURE = [
  'NOS',
  'KG',
  'LITRE',
  'METRE',
  'BOX',
  'SET',
  'PACK',
  'REAM',
] as const;
export const unitOfMeasureSchema = z.enum(UNITS_OF_MEASURE);
export type UnitOfMeasure = z.infer<typeof unitOfMeasureSchema>;

export const UNIT_OF_MEASURE_LABELS: Record<UnitOfMeasure, string> = {
  NOS: 'Numbers (nos)',
  KG: 'Kilograms (kg)',
  LITRE: 'Litres',
  METRE: 'Metres',
  BOX: 'Boxes',
  SET: 'Sets',
  PACK: 'Packs',
  REAM: 'Reams',
};

/** What a cosmetics manufacturer buys. */
export const ITEM_CATEGORIES = [
  'RAW_MATERIALS',
  'FRAGRANCES',
  'PACKAGING',
  'LAB_SUPPLIES',
  'PRODUCTION_CONSUMABLES',
  'MARKETING_MATERIALS',
] as const;
export const itemCategorySchema = z.enum(ITEM_CATEGORIES);
export type ItemCategory = z.infer<typeof itemCategorySchema>;

export const ITEM_CATEGORY_LABELS: Record<ItemCategory, string> = {
  RAW_MATERIALS: 'Raw materials',
  FRAGRANCES: 'Fragrances',
  PACKAGING: 'Packaging',
  LAB_SUPPLIES: 'Lab supplies',
  PRODUCTION_CONSUMABLES: 'Production consumables',
  MARKETING_MATERIALS: 'Marketing materials',
};

export const REQUISITION_STATUSES = [
  'DRAFT',
  'SUBMITTED',
  'MANAGER_APPROVED',
  'APPROVED',
  'REJECTED',
  'PO_CREATED',
  'CANCELLED',
] as const;
export const requisitionStatusSchema = z.enum(REQUISITION_STATUSES);
export type RequisitionStatus = z.infer<typeof requisitionStatusSchema>;

export const REQUISITION_STATUS_LABELS: Record<RequisitionStatus, string> = {
  DRAFT: 'Draft',
  SUBMITTED: 'Submitted',
  MANAGER_APPROVED: 'Manager approved',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  PO_CREATED: 'PO created',
  CANCELLED: 'Cancelled',
};

export const PURCHASE_ORDER_STATUSES = [
  'ISSUED',
  'PARTIALLY_RECEIVED',
  'RECEIVED',
  'CANCELLED',
] as const;
export const purchaseOrderStatusSchema = z.enum(PURCHASE_ORDER_STATUSES);
export type PurchaseOrderStatus = z.infer<typeof purchaseOrderStatusSchema>;

export const PURCHASE_ORDER_STATUS_LABELS: Record<PurchaseOrderStatus, string> = {
  ISSUED: 'Issued',
  PARTIALLY_RECEIVED: 'Partly received',
  RECEIVED: 'Received',
  CANCELLED: 'Cancelled',
};

/** What a requisition's history records for each status change. */
export const APPROVAL_ACTION_TYPES = [
  'SUBMIT',
  'RESUBMIT',
  'MANAGER_APPROVE',
  'FINANCE_APPROVE',
  'REJECT',
  'CANCEL',
  'PO_CREATE',
  'PO_CANCEL',
] as const;
export const approvalActionTypeSchema = z.enum(APPROVAL_ACTION_TYPES);
export type ApprovalActionType = z.infer<typeof approvalActionTypeSchema>;

/** The actions that are approval decisions: each gets its own APR number. */
export const APPROVAL_DECISIONS: readonly ApprovalActionType[] = [
  'MANAGER_APPROVE',
  'FINANCE_APPROVE',
  'REJECT',
];

export const APPROVAL_ACTION_LABELS: Record<ApprovalActionType, string> = {
  SUBMIT: 'Submitted for approval',
  RESUBMIT: 'Resubmitted for approval',
  MANAGER_APPROVE: 'Approved by manager',
  FINANCE_APPROVE: 'Approved by finance',
  REJECT: 'Rejected',
  CANCEL: 'Cancelled',
  PO_CREATE: 'Purchase order created',
  PO_CANCEL: 'Purchase order cancelled, back to approved',
};
