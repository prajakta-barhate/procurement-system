import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';
import type { z } from 'zod';
import { type QueryParamValue, queryParamText } from '@/lib/api-client';

type QueryValue = QueryParamValue;

/**
 * List state (page, search, sort, filters) lives in the URL, parsed with the same shared schema
 * the API uses, so links and the back button keep the view. Invalid values fall back to defaults.
 */
export function useListQuery<S extends z.ZodType<Record<string, QueryValue>>>(schema: S) {
  const [searchParams, setSearchParams] = useSearchParams();

  const query = useMemo((): z.output<S> => {
    const parsed = schema.safeParse(Object.fromEntries(searchParams));
    return parsed.success ? parsed.data : schema.parse({});
  }, [schema, searchParams]);

  const update = useCallback(
    (changes: Partial<Record<keyof z.output<S> & string, QueryValue>>) => {
      setSearchParams((current) => {
        const next = new URLSearchParams(current);
        for (const [key, value] of Object.entries(changes)) {
          const text = queryParamText(value);
          if (text === '') next.delete(key);
          else next.set(key, text);
        }
        // A new search, filter or sort starts again from the first page.
        if (!('page' in changes)) next.delete('page');
        return next;
      });
    },
    [setSearchParams],
  );

  return { query, update };
}
