import type { Role } from '@procurement/shared';
import { Eye, ShieldAlert } from 'lucide-react';
import { Link } from 'react-router';
import { describeRoles } from '@/lib/roles';

interface NoAccessProps {
  /** What the user tried to do, e.g. "edit vendors". */
  action: string;
  allowedRoles: readonly Role[];
  back: { to: string; label: string };
}

/** Shown instead of a page the current role may not use. */
export function NoAccess({ action, allowedRoles, back }: NoAccessProps) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-lg border border-slate-200 bg-white p-6">
      <div className="flex items-center gap-2 font-medium">
        <ShieldAlert aria-hidden className="size-5 text-slate-500" />
        You can't {action}
      </div>
      <p className="text-sm text-slate-600">
        Only {describeRoles(allowedRoles)} can do this. Switch user in the header to try it.
      </p>
      <Link to={back.to} className="text-sm text-brand underline underline-offset-4">
        {back.label}
      </Link>
    </div>
  );
}

/** Tells a user who can only read a page which role can change things. */
export function ViewOnlyHint({ action, allowedRoles }: Omit<NoAccessProps, 'back'>) {
  return (
    <p className="flex items-center gap-1.5 text-sm text-slate-600">
      <Eye aria-hidden className="size-4" />
      View only. Switch to {describeRoles(allowedRoles)} to {action}.
    </p>
  );
}
