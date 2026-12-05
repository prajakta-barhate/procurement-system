import type { Role, UserSummary } from '@procurement/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { type RenderResult, render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { createMemoryRouter } from 'react-router';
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

interface PageOptions {
  role: Role;
  path: string;
  route: string;
}

/** Renders a page inside the router, query client and a fixed current user. */
export function renderPage(page: ReactNode, { role, path, route }: PageOptions): RenderResult {
  const user = testUser(role);
  // A data router, like the app's, so hooks such as useBlocker work in tests.
  const router = createMemoryRouter(
    [
      { path, element: page },
      { path: '*', element: <p>Navigated away</p> },
    ],
    { initialEntries: [route] },
  );
  return renderWithQueryClient(
    <CurrentUserContext value={{ currentUser: user, users: [user], switchUser: () => undefined }}>
      <RouterProvider router={router} />
    </CurrentUserContext>,
  );
}
