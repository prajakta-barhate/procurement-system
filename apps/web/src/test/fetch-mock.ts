import { vi } from 'vitest';

type Route = (url: string, init?: RequestInit) => Response | Promise<Response>;

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

export function mockFetch(route: Route) {
  const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) =>
    Promise.resolve(route(input instanceof Request ? input.url : String(input), init)),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}
