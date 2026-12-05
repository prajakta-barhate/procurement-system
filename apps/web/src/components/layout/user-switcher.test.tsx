import type { UserSummary } from '@procurement/shared';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CurrentUserProvider } from '@/lib/current-user-provider';
import { useCurrentUser } from '@/lib/current-user-context';
import { jsonResponse, mockFetch } from '@/test/fetch-mock';
import { renderWithQueryClient } from '@/test/render';
import { UserSwitcher } from './user-switcher';

const department = { id: '0a5e4f0e-0001-4000-8000-000000000001', code: 'IT', name: 'IT' };
const USERS: UserSummary[] = [
  {
    id: '0a5e4f0e-0002-4000-8000-000000000001',
    name: 'Priya Sharma',
    email: 'priya@example.com',
    role: 'REQUESTER',
    department,
  },
  {
    id: '0a5e4f0e-0002-4000-8000-000000000005',
    name: 'Neha Gupta',
    email: 'neha@example.com',
    role: 'APPROVER_FINANCE',
    department,
  },
];

function CurrentUserName() {
  return <p data-testid="current">{useCurrentUser().currentUser.name}</p>;
}

function renderSwitcher() {
  return renderWithQueryClient(
    <CurrentUserProvider>
      <UserSwitcher />
      <CurrentUserName />
    </CurrentUserProvider>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('UserSwitcher', () => {
  it('lists every demo user with role and department', async () => {
    mockFetch(() => jsonResponse(USERS));
    renderSwitcher();

    const select = await screen.findByLabelText('Acting as');
    expect(select).toHaveValue(USERS[0]?.id);
    expect(screen.getByRole('option', { name: 'Neha Gupta · Finance · IT' })).toBeInTheDocument();
  });

  it('switches the current user and remembers the choice', async () => {
    mockFetch(() => jsonResponse(USERS));
    renderSwitcher();

    await userEvent.selectOptions(
      await screen.findByLabelText('Acting as'),
      'Neha Gupta · Finance · IT',
    );

    expect(screen.getByTestId('current')).toHaveTextContent('Neha Gupta');
    expect(window.localStorage.getItem('procurement.currentUserId')).toBe(USERS[1]?.id);
  });

  it('starts with the remembered user', async () => {
    window.localStorage.setItem('procurement.currentUserId', USERS[1]?.id ?? '');
    mockFetch(() => jsonResponse(USERS));
    renderSwitcher();

    expect(await screen.findByTestId('current')).toHaveTextContent('Neha Gupta');
  });

  it('falls back to the first user when the remembered one no longer exists', async () => {
    window.localStorage.setItem('procurement.currentUserId', 'deleted-user');
    mockFetch(() => jsonResponse(USERS));
    renderSwitcher();

    expect(await screen.findByTestId('current')).toHaveTextContent('Priya Sharma');
  });

  it('shows an error with a retry button when users cannot be loaded', async () => {
    const fetchMock = mockFetch(() =>
      jsonResponse({ error: { code: 'INTERNAL_ERROR', message: 'Down' } }, 500),
    );
    renderSwitcher();

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load demo users');
    fetchMock.mockImplementation(() => Promise.resolve(jsonResponse(USERS)));
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByTestId('current')).toHaveTextContent('Priya Sharma');
  });
});
