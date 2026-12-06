import { MASTER_DATA_DELETE_ROLES, MASTER_DATA_MANAGER_ROLES, hasRole } from '@procurement/shared';
import { useCurrentUser } from '@/lib/current-user-context';

export function useVendorPermissions() {
  const { role } = useCurrentUser().currentUser;
  return {
    canEdit: hasRole(role, MASTER_DATA_MANAGER_ROLES),
    canDelete: hasRole(role, MASTER_DATA_DELETE_ROLES),
  };
}
