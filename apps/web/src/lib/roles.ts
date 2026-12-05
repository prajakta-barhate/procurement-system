import { ROLE_LABELS, type Role } from '@procurement/shared';

/** "Admin or Purchase officer" from a list of roles. */
export function describeRoles(roles: readonly Role[]): string {
  const labels = roles.map((role) => ROLE_LABELS[role]);
  if (labels.length <= 1) return labels.join('');
  return `${labels.slice(0, -1).join(', ')} or ${labels.at(-1) ?? ''}`;
}
