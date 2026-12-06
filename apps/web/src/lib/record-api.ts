import { paginatedSchema } from '@procurement/shared';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { z } from 'zod';
import { type QueryParamValue, apiDelete, apiGet, apiWrite, toQueryString } from '@/lib/api-client';
import { useCurrentUser } from '@/lib/current-user-context';

type ListQuery = Record<string, QueryParamValue>;

interface RecordApiOptions<TSummary> {
  /** List rows' schema when lists return a summary rather than the full record. */
  listSchema?: z.ZodType<TSummary>;
}

/**
 * TanStack Query hooks for a REST resource with list, get, create, update, soft delete and
 * workflow actions, e.g. createRecordApi('vendors', vendorSchema). Keys include the acting
 * user, because what a user may see (and may do) can differ by role.
 */
export function createRecordApi<
  TRecord extends { id: string },
  TInput,
  TUpdate,
  TSummary extends { id: string } = TRecord,
>(resource: string, schema: z.ZodType<TRecord>, options: RecordApiOptions<TSummary> = {}) {
  const basePath = `/api/${resource}`;
  // Without a list schema, TSummary is TRecord (its default), so the record schema fits.
  const pageSchema = paginatedSchema(
    options.listSchema ?? (schema as unknown as z.ZodType<TSummary>),
  );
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

  /**
   * A workflow action, POST /:id/<action> (e.g. submit), which returns the updated record.
   * The record's page shows the new state at once; lists refresh.
   */
  function useAction(action: string) {
    const userId = useCurrentUser().currentUser.id;
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: ({ id, body = {} }: { id: string; body?: unknown }) =>
        apiWrite('POST', `${basePath}/${id}/${action}`, body, schema, { userId }),
      onSuccess: (record) => {
        queryClient.setQueryData(keys.detail(userId, record.id), record);
        return queryClient.invalidateQueries({ queryKey: keys.lists });
      },
    });
  }

  /**
   * Another list of this resource at its own path (e.g. an approval inbox). Its cache is
   * kept with the resource's lists, so every write and action refreshes it too.
   */
  function useListAt<TRow>(path: string, rowSchema: z.ZodType<TRow>, query: ListQuery) {
    const userId = useCurrentUser().currentUser.id;
    const rowsSchema = paginatedSchema(rowSchema);
    return useQuery({
      queryKey: [...keys.lists, path, userId, query],
      queryFn: ({ signal }) =>
        apiGet(`${path}${toQueryString(query)}`, rowsSchema, { userId, signal }),
      placeholderData: keepPreviousData,
    });
  }

  return { useList, useOne, useCreate, useUpdate, useDelete, useAction, useListAt };
}
