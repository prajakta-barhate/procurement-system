import type { Role, UserSummary } from '@procurement/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { type RenderResult, render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { type RouteObject, createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { CurrentUserContext } from '@/lib/current-user-context';

export function renderWithQueryClient(ui: ReactNode): RenderResult {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

export function testUser(role: Role): UserSummary {
  return {
    id: '0a5e4f0e-0002-4000-8000-0000000000aa',
    name: `Test ${role}`,
    email: 'test@example.com',
    role,
    department: { id: '0a5e4f0e-0001-4000-8000-0000000000aa', code: 'IT', name: 'IT' },
  };
}

interface RouteOptions {
  role: Role;
  route: string;
  /** Other demo users, e.g. for the approval guide; the current user is always included. */
  otherUsers?: UserSummary[];
}

/** Renders routes (e.g. a layout and several pages) with a fixed current user. */
export function renderRoutes(
  routes: RouteObject[],
  { role, route, otherUsers = [] }: RouteOptions,
): RenderResult {
  const user = testUser(role);
  // A data router, like the app's, so hooks such as useBlocker work in tests.
  const router = createMemoryRouter(routes, { initialEntries: [route] });
  return renderWithQueryClient(
    <CurrentUserContext
      value={{
        currentUser: user,
        users: [user, ...otherUsers],
        switchUser: () => undefined,
        signOut: () => undefined,
      }}
    >
      <RouterProvider router={router} />
    </CurrentUserContext>,
  );
}

/** Renders a page inside the router, query client and a fixed current user. */
export function renderPage(
  page: ReactNode,
  { path, ...options }: RouteOptions & { path: string },
): RenderResult {
  return renderRoutes(
    [
      { path, element: page },
      { path: '*', element: <p>Navigated away</p> },
    ],
    options,
  );
}
