import { z } from 'zod';
import { emptyToUndefined } from './common.js';

export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

export const sortOrderSchema = z.enum(['asc', 'desc']);
export type SortOrder = z.infer<typeof sortOrderSchema>;

interface ListQueryOptions {
  /** e.g. 'desc' for document lists that show the newest first. */
  defaultSortOrder?: SortOrder;
}

/**
 * Query string for a server-paginated list. `sortBy` only accepts the given columns and
 * defaults to the first one.
 */
export function listQuerySchema<const T extends readonly [string, ...string[]]>(
  sortFields: T,
  { defaultSortOrder = 'asc' }: ListQueryOptions = {},
) {
  return z.object({
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
    search: z.preprocess(emptyToUndefined, z.string().trim().max(100).optional()),
    sortBy: z.enum(sortFields).default(sortFields[0]),
    sortOrder: sortOrderSchema.default(defaultSortOrder),
  });
}

export const pageMetaSchema = z.object({
  page: z.number().int(),
  pageSize: z.number().int(),
  total: z.number().int(),
  totalPages: z.number().int(),
});

export type PageMeta = z.infer<typeof pageMetaSchema>;

export function paginatedSchema<T extends z.ZodType>(item: T) {
  return z.object({ data: z.array(item), meta: pageMetaSchema });
}

export interface Paginated<T> {
  data: T[];
  meta: PageMeta;
}

export const idParamsSchema = z.object({ id: z.uuid({ error: 'id must be a UUID' }) });
export type IdParams = z.infer<typeof idParamsSchema>;
