import { type ErrorCode, USER_ID_HEADER, errorResponseSchema } from '@procurement/shared';
import { z } from 'zod';

const fieldErrorsSchema = z.object({
  fieldErrors: z.record(z.string(), z.array(z.string()).optional()),
});

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  /** Per-field messages the API sent (validation errors, duplicate codes), if any. */
  get fieldErrors(): Record<string, string> {
    const parsed = fieldErrorsSchema.safeParse(this.details);
    if (!parsed.success) return {};
    const entries = Object.entries(parsed.data.fieldErrors).flatMap(([field, messages]) =>
      messages?.[0] ? [[field, messages[0]] as const] : [],
    );
    return Object.fromEntries(entries);
  }
}

interface RequestOptions {
  userId?: string;
  signal?: AbortSignal;
}

type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE';

async function readError(response: Response): Promise<ApiError> {
  const body: unknown = await response.json().catch(() => null);
  const parsed = errorResponseSchema.safeParse(body);
  if (parsed.success) {
    const { code, message, details } = parsed.data.error;
    return new ApiError(response.status, code, message, details);
  }
  return new ApiError(response.status, 'INTERNAL_ERROR', `Request failed (${response.status})`);
}

async function send(
  method: Method,
  path: string,
  options: RequestOptions & { body?: unknown },
): Promise<Response> {
  const headers = new Headers({ accept: 'application/json' });
  if (options.userId) headers.set(USER_ID_HEADER, options.userId);
  if (options.body !== undefined) headers.set('content-type', 'application/json');
  let response: Response;
  try {
    response = await fetch(path, {
      method,
      headers,
      signal: options.signal ?? null,
      ...(options.body !== undefined && { body: JSON.stringify(options.body) }),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiError(0, 'INTERNAL_ERROR', 'Cannot reach the server. Check your connection.');
  }
  if (!response.ok) throw await readError(response);
  return response;
}

export async function apiGet<T>(
  path: string,
  schema: z.ZodType<T>,
  options: RequestOptions = {},
): Promise<T> {
  const response = await send('GET', path, options);
  return schema.parse(await response.json());
}

/** POST/PATCH that returns a body parsed with `schema`. */
export async function apiWrite<T>(
  method: 'POST' | 'PATCH',
  path: string,
  body: unknown,
  schema: z.ZodType<T>,
  options: RequestOptions = {},
): Promise<T> {
  const response = await send(method, path, { ...options, body });
  return schema.parse(await response.json());
}

export async function apiDelete(path: string, options: RequestOptions = {}): Promise<void> {
  await send('DELETE', path, options);
}

export type QueryParamValue = string | number | readonly string[] | undefined;

/** A query value as text; several choices are joined with commas ("DRAFT,SUBMITTED"). */
export function queryParamText(value: QueryParamValue): string {
  if (value === undefined) return '';
  return typeof value === 'object' ? value.join(',') : String(value);
}

/** Builds a query string, leaving out empty values. */
export function toQueryString(params: Record<string, QueryParamValue>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    const text = queryParamText(value);
    if (text !== '') search.set(key, text);
  }
  const text = search.toString();
  return text ? `?${text}` : '';
}
