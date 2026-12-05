import {
  type Vendor,
  type VendorInput,
  type VendorListQuery,
  type VendorUpdate,
  paginatedSchema,
  vendorSchema,
} from '@procurement/shared';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiDelete, apiGet, apiWrite, toQueryString } from '@/lib/api-client';
import { useCurrentUser } from '@/lib/current-user-context';

const vendorPageSchema = paginatedSchema(vendorSchema);

const vendorKeys = {
  all: ['vendors'] as const,
  lists: ['vendors', 'list'] as const,
  details: ['vendors', 'detail'] as const,
  list: (userId: string, query: VendorListQuery) => ['vendors', 'list', userId, query] as const,
  detail: (userId: string, id: string) => ['vendors', 'detail', userId, id] as const,
};

export function useVendors(query: VendorListQuery) {
  const userId = useCurrentUser().currentUser.id;
  return useQuery({
    queryKey: vendorKeys.list(userId, query),
    queryFn: ({ signal }) =>
      apiGet(`/api/vendors${toQueryString(query)}`, vendorPageSchema, { userId, signal }),
    // Keep the current page on screen while the next one loads.
    placeholderData: keepPreviousData,
  });
}

export function useVendor(id: string) {
  const userId = useCurrentUser().currentUser.id;
  return useQuery({
    queryKey: vendorKeys.detail(userId, id),
    queryFn: ({ signal }) => apiGet(`/api/vendors/${id}`, vendorSchema, { userId, signal }),
  });
}

function useInvalidateVendors() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: vendorKeys.all });
}

export function useCreateVendor() {
  const userId = useCurrentUser().currentUser.id;
  const invalidate = useInvalidateVendors();
  return useMutation({
    mutationFn: (input: VendorInput) =>
      apiWrite('POST', '/api/vendors', input, vendorSchema, { userId }),
    onSuccess: invalidate,
  });
}

export function useUpdateVendor(id: string) {
  const userId = useCurrentUser().currentUser.id;
  const invalidate = useInvalidateVendors();
  return useMutation({
    mutationFn: (changes: VendorUpdate) =>
      apiWrite('PATCH', `/api/vendors/${id}`, changes, vendorSchema, { userId }),
    onSuccess: invalidate,
  });
}

export function useDeleteVendor() {
  const userId = useCurrentUser().currentUser.id;
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (vendor: Vendor) => apiDelete(`/api/vendors/${vendor.id}`, { userId }),
    // Refresh lists now, but do not refetch an open details page: it would flash a 404
    // for the vendor just deleted before the page navigates away.
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: vendorKeys.lists }),
        queryClient.invalidateQueries({ queryKey: vendorKeys.details, refetchType: 'none' }),
      ]),
  });
}
