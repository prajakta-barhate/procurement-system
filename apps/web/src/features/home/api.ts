import { healthResponseSchema } from '@procurement/shared';
import { useQuery } from '@tanstack/react-query';
import { apiGet } from '@/lib/api-client';

export function useHealth() {
  return useQuery({
    queryKey: ['health'],
    queryFn: ({ signal }) => apiGet('/api/health', healthResponseSchema, { signal }),
  });
}
