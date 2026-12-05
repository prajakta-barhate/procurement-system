import type { Role } from './enums.js';

// One source for role rules: the API enforces them, the web uses them to hide actions.
export const VENDOR_MANAGER_ROLES: readonly Role[] = ['ADMIN', 'PURCHASE_OFFICER'];
export const VENDOR_DELETE_ROLES: readonly Role[] = ['ADMIN'];

export function hasRole(role: Role, allowed: readonly Role[]): boolean {
  return allowed.includes(role);
}
