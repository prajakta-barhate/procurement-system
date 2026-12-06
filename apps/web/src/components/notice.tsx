import { CheckCircle2, X } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router';
import { z } from 'zod';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { originState } from '@/lib/navigation-origin';

const noticeStateSchema = z.object({ notice: z.string() });

/** Shows a one-off success message passed in navigation state, e.g. after saving a form. */
export function NavigationNotice() {
  const location = useLocation();
  const navigate = useNavigate();
  const parsed = noticeStateSchema.safeParse(location.state);
  if (!parsed.success) return null;

  const dismiss = () => {
    void navigate(`${location.pathname}${location.search}`, {
      replace: true,
      state: originState(location.state) ?? null,
    });
  };

  return (
    <Alert tone="success" className="flex items-center justify-between gap-3">
      <span className="flex items-center gap-2">
        <CheckCircle2 aria-hidden className="size-4" />
        {parsed.data.notice}
      </span>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Dismiss"
        onClick={dismiss}
        className="size-7 hover:bg-current/10"
      >
        <X aria-hidden className="size-4" />
      </Button>
    </Alert>
  );
}
