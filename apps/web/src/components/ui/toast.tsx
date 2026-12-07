import { X } from 'lucide-react';
import { type ReactNode, useEffect } from 'react';
import { Alert } from './alert';
import { Button } from './button';

/** How long a toast stays when nobody closes it. */
export const TOAST_DURATION_MS = 10_000;

interface ToastProps {
  children: ReactNode;
  onClose: () => void;
}

/**
 * A short message in the corner that closes itself. Use it only for news that is also
 * shown elsewhere on screen, since it disappears.
 */
export function Toast({ children, onClose }: ToastProps) {
  useEffect(() => {
    const timer = window.setTimeout(onClose, TOAST_DURATION_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [onClose]);

  return (
    <div className="fixed right-4 bottom-4 z-50 w-[min(24rem,calc(100vw-2rem))] shadow-lg">
      <Alert tone="info" className="flex items-start justify-between gap-3">
        <div className="space-y-1">{children}</div>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Close"
          onClick={onClose}
          className="size-7 shrink-0 hover:bg-current/10"
        >
          <X aria-hidden className="size-4" />
        </Button>
      </Alert>
    </div>
  );
}
