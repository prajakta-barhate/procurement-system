import { VENDOR_DELETE_ROLES, VENDOR_MANAGER_ROLES, hasRole } from '@procurement/shared';
import { useCurrentUser } from '@/lib/current-user-context';

export function useVendorPermissions() {
  const { role } = useCurrentUser().currentUser;
  return {
    canEdit: hasRole(role, VENDOR_MANAGER_ROLES),
    canDelete: hasRole(role, VENDOR_DELETE_ROLES),
  };
}
