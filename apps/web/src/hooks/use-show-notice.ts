import { useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { originState } from '@/lib/navigation-origin';

/**
 * Shows a success message on the current page (read by NavigationNotice), e.g. after an
 * action that does not navigate away. Filters in the URL and the back link are kept.
 */
export function useShowNotice() {
  const location = useLocation();
  const navigate = useNavigate();
  return useCallback(
    (notice: string) => {
      void navigate(`${location.pathname}${location.search}`, {
        replace: true,
        state: { ...originState(location.state), notice },
      });
    },
    [location.pathname, location.search, location.state, navigate],
  );
}
