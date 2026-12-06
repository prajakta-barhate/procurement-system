import { paginatedSchema } from '@procurement/shared';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { z } from 'zod';
import { apiDelete, apiGet, apiWrite, toQueryString } from '@/lib/api-client';
import { useCurrentUser } from '@/lib/current-user-context';

type ListQuery = Record<string, string | number | undefined>;

/**
 * TanStack Query hooks for a REST resource with list, get, create, update and soft delete,
 * e.g. createRecordApi('vendors', vendorSchema). Keys include the acting user, because
 * what a user may see can differ by role.
 */
export function createRecordApi<TRecord extends { id: string }, TInput, TUpdate>(
  resource: string,
  schema: z.ZodType<TRecord>,
) {
  const basePath = `/api/${resource}`;
  const pageSchema = paginatedSchema(schema);
  const keys = {
    all: [resource] as const,
    lists: [resource, 'list'] as const,
    details: [resource, 'detail'] as const,
    list: (userId: string, query: ListQuery) => [resource, 'list', userId, query] as const,
    detail: (userId: string, id: string) => [resource, 'detail', userId, id] as const,
  };

  function useList(query: ListQuery) {
    const userId = useCurrentUser().currentUser.id;
    return useQuery({
      queryKey: keys.list(userId, query),
      queryFn: ({ signal }) =>
        apiGet(`${basePath}${toQueryString(query)}`, pageSchema, { userId, signal }),
      // Keep the current page on screen while the next one loads.
      placeholderData: keepPreviousData,
    });
  }

  function useOne(id: string) {
    const userId = useCurrentUser().currentUser.id;
    return useQuery({
      queryKey: keys.detail(userId, id),
      queryFn: ({ signal }) => apiGet(`${basePath}/${id}`, schema, { userId, signal }),
    });
  }

  function useCreate() {
    const userId = useCurrentUser().currentUser.id;
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: (input: TInput) => apiWrite('POST', basePath, input, schema, { userId }),
      onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.all }),
    });
  }

  function useUpdate(id: string) {
    const userId = useCurrentUser().currentUser.id;
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: (changes: TUpdate) =>
        apiWrite('PATCH', `${basePath}/${id}`, changes, schema, { userId }),
      onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.all }),
    });
  }

  function useDelete() {
    const userId = useCurrentUser().currentUser.id;
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: (record: TRecord) => apiDelete(`${basePath}/${record.id}`, { userId }),
      // Refresh lists now, but do not refetch an open details page: it would flash a 404
      // for the record just deleted before the page navigates away.
      onSuccess: () =>
        Promise.all([
          queryClient.invalidateQueries({ queryKey: keys.lists }),
          queryClient.invalidateQueries({ queryKey: keys.details, refetchType: 'none' }),
        ]),
    });
  }

  return { useList, useOne, useCreate, useUpdate, useDelete };
}
