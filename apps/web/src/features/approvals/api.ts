import { approvalRulesSchema } from '@procurement/shared';
import { useQuery } from '@tanstack/react-query';
import { apiGet } from '@/lib/api-client';

/** The approval rules the server applies (the finance threshold); they change only on deploy. */
export function useApprovalRules() {
  return useQuery({
    queryKey: ['approvals', 'rules'],
    queryFn: ({ signal }) => apiGet('/api/approvals/rules', approvalRulesSchema, { signal }),
    staleTime: Infinity,
  });
}
