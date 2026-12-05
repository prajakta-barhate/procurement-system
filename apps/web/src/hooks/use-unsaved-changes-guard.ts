import { useCallback, useEffect, useRef } from 'react';
import { type Blocker, useBlocker } from 'react-router';

export interface UnsavedChangesGuard {
  blocker: Blocker;
  /** Runs an action (e.g. save then navigate) during which leaving is allowed. */
  allowLeavingDuring: <T>(action: () => Promise<T>) => Promise<T>;
}

/**
 * Asks before leaving a page with unsaved changes: in-app links, Cancel and the back
 * button show a dialog (render <UnsavedChangesDialog blocker={guard.blocker} />);
 * closing or reloading the tab shows the browser's own prompt.
 */
export function useUnsavedChangesGuard(hasUnsavedChanges: boolean): UnsavedChangesGuard {
  const leaving = useRef(false);

  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      hasUnsavedChanges && !leaving.current && currentLocation.pathname !== nextLocation.pathname,
  );

  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => {
      window.removeEventListener('beforeunload', warn);
    };
  }, [hasUnsavedChanges]);

  const allowLeavingDuring = useCallback(async <T>(action: () => Promise<T>) => {
    leaving.current = true;
    try {
      return await action();
    } finally {
      leaving.current = false;
    }
  }, []);

  return { blocker, allowLeavingDuring };
}
