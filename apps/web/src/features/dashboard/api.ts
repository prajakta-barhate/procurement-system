import { type DashboardQuery, dashboardSummarySchema } from '@procurement/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { apiGet, toQueryString } from '@/lib/api-client';
import { useCurrentUser } from '@/lib/current-user-context';

/** The dashboard figures for the filters; the previous figures stay while new ones load. */
export function useDashboardSummary(query: DashboardQuery) {
  const userId = useCurrentUser().currentUser.id;
  return useQuery({
    queryKey: ['dashboard', userId, query],
    queryFn: ({ signal }) =>
      apiGet(`/api/dashboard/summary${toQueryString(query)}`, dashboardSummarySchema, {
        userId,
        signal,
      }),
    placeholderData: keepPreviousData,
    // Approvals and orders change these figures, so every visit fetches them afresh.
    staleTime: 0,
  });
}
