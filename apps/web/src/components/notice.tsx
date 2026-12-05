import { CheckCircle2, X } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router';
import { z } from 'zod';

const noticeStateSchema = z.object({ notice: z.string() });

/** Shows a one-off success message passed in navigation state, e.g. after saving a form. */
export function NavigationNotice() {
  const location = useLocation();
  const navigate = useNavigate();
  const parsed = noticeStateSchema.safeParse(location.state);
  if (!parsed.success) return null;

  const dismiss = () => {
    void navigate(`${location.pathname}${location.search}`, { replace: true, state: null });
  };

  return (
    <div
      role="status"
      className="flex items-center justify-between gap-3 rounded-md border border-green-200 bg-green-50 px-4 py-2.5 text-sm text-green-800"
    >
      <span className="flex items-center gap-2">
        <CheckCircle2 aria-hidden className="size-4" />
        {parsed.data.notice}
      </span>
      <button
        type="button"
        aria-label="Dismiss"
        onClick={dismiss}
        className="rounded p-1 hover:bg-green-100"
      >
        <X aria-hidden className="size-4" />
      </button>
    </div>
  );
}
