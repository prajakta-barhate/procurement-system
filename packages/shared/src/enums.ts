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
