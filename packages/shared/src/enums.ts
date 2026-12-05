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
