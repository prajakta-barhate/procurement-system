import { ShieldAlert } from 'lucide-react';
import { Link } from 'react-router';

export function NoAccess({ action }: { action: string }) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-lg border border-slate-200 bg-white p-6">
      <div className="flex items-center gap-2 font-medium">
        <ShieldAlert aria-hidden className="size-5 text-slate-500" />
        You can't {action}
      </div>
      <p className="text-sm text-slate-600">
        Only an Admin or a Purchase officer can do this. Switch user in the header to try it.
      </p>
      <Link to="/vendors" className="text-sm text-brand underline underline-offset-4">
        Back to vendors
      </Link>
    </div>
  );
}
