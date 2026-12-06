import type { Role } from './enums.js';

// One source for role rules: the API enforces them, the web uses them to hide actions.

/** Who may add and edit master data (vendors, items). */
export const MASTER_DATA_MANAGER_ROLES: readonly Role[] = ['ADMIN', 'PURCHASE_OFFICER'];
/** Who may delete master data. */
export const MASTER_DATA_DELETE_ROLES: readonly Role[] = ['ADMIN'];

/** Who may raise purchase requisitions. Editing and submitting is then for the owner only. */
export const REQUISITION_CREATOR_ROLES: readonly Role[] = ['REQUESTER', 'ADMIN'];

export function hasRole(role: Role, allowed: readonly Role[]): boolean {
  return allowed.includes(role);
}
