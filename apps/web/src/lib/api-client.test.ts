import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { jsonResponse, mockFetch } from '@/test/fetch-mock';
import { ApiError, apiGet } from './api-client';

const schema = z.object({ ok: z.boolean() });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('apiGet', () => {
  it('returns the parsed body and sends x-user-id when given', async () => {
    const fetchMock = mockFetch(() => jsonResponse({ ok: true }));

    await expect(apiGet('/api/thing', schema, { userId: 'u-1' })).resolves.toEqual({ ok: true });
    const headers = new Headers(fetchMock.mock.calls[0]?.[1]?.headers);
    expect(headers.get('x-user-id')).toBe('u-1');
  });

  it('turns an error envelope into an ApiError with its code and message', async () => {
    mockFetch(() => jsonResponse({ error: { code: 'FORBIDDEN', message: 'Not allowed' } }, 403));

    const error = await apiGet('/api/thing', schema).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 403, code: 'FORBIDDEN', message: 'Not allowed' });
  });

  it('falls back to a generic error when the body is not an envelope', async () => {
    mockFetch(() => new Response('Bad gateway', { status: 502 }));

    await expect(apiGet('/api/thing', schema)).rejects.toMatchObject({
      status: 502,
      code: 'INTERNAL_ERROR',
    });
  });

  it('reports a network failure as an ApiError with status 0', async () => {
    mockFetch(() => Promise.reject(new TypeError('Failed to fetch')));

    await expect(apiGet('/api/thing', schema)).rejects.toMatchObject({
      status: 0,
      message: 'Cannot reach the server. Check your connection.',
    });
  });

  it('rejects a response that does not match the schema', async () => {
    mockFetch(() => jsonResponse({ ok: 'yes' }));

    await expect(apiGet('/api/thing', schema)).rejects.toThrow();
  });
});
