import type { Role } from './enums.js';

// One source for role rules: the API enforces them, the web uses them to hide actions.

/** Who may add and edit master data (vendors, items). */
export const MASTER_DATA_MANAGER_ROLES: readonly Role[] = ['ADMIN', 'PURCHASE_OFFICER'];
/** Who may delete master data. */
export const MASTER_DATA_DELETE_ROLES: readonly Role[] = ['ADMIN'];

/** Who may raise purchase requisitions. Editing and submitting is then for the owner only. */
export const REQUISITION_CREATOR_ROLES: readonly Role[] = ['REQUESTER', 'ADMIN'];

/** Who approves at the manager step (SUBMITTED). Managers only for their own department. */
export const MANAGER_APPROVER_ROLES: readonly Role[] = ['APPROVER_MANAGER', 'ADMIN'];
/** Who approves at the finance step (MANAGER_APPROVED), for every department. */
export const FINANCE_APPROVER_ROLES: readonly Role[] = ['APPROVER_FINANCE', 'ADMIN'];
/** Who turns approved requisitions into purchase orders, receives goods and cancels orders. */
export const PURCHASE_ORDER_ROLES: readonly Role[] = ['PURCHASE_OFFICER', 'ADMIN'];

/** Everyone with an approval inbox. */
export const APPROVER_ROLES: readonly Role[] = ['APPROVER_MANAGER', 'APPROVER_FINANCE', 'ADMIN'];

export function hasRole(role: Role, allowed: readonly Role[]): boolean {
  return allowed.includes(role);
}
