import type { UserSummary } from '@procurement/shared';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useCurrentUser } from '@/lib/current-user-context';
import { CurrentUserProvider } from '@/lib/current-user-provider';
import { jsonResponse, mockFetch } from '@/test/fetch-mock';
import { renderWithQueryClient } from '@/test/render';
import { DemoUsersInfo, SignOutButton, UserMenu } from './user-controls';

const IT = {
  id: '0a5e4f0e-0001-4000-8000-000000000001',
  code: 'IT',
  name: 'Information Technology',
};
const FIN = { id: '0a5e4f0e-0001-4000-8000-000000000004', code: 'FIN', name: 'Finance' };
const USERS: UserSummary[] = [
  {
    id: '0a5e4f0e-0002-4000-8000-000000000001',
    name: 'Priya Sharma',
    email: 'priya.sharma@example.com',
    role: 'REQUESTER',
    department: IT,
  },
  {
    id: '0a5e4f0e-0002-4000-8000-000000000005',
    name: 'Neha Gupta',
    email: 'neha.gupta@example.com',
    role: 'APPROVER_FINANCE',
    department: FIN,
  },
];

function CurrentUserName() {
  return <p data-testid="current">{useCurrentUser().currentUser.name}</p>;
}

function renderControls() {
  mockFetch(() => jsonResponse(USERS));
  return renderWithQueryClient(
    <CurrentUserProvider>
      <DemoUsersInfo />
      <UserMenu />
      <SignOutButton />
      <CurrentUserName />
    </CurrentUserProvider>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

describe('user controls', () => {
  it('shows the signed-in user’s details from the user icon', async () => {
    renderControls();

    await userEvent.click(await screen.findByRole('button', { name: 'Signed in as Priya Sharma' }));
    const details = await screen.findByRole('dialog', { name: 'Signed-in user' });
    expect(details).toHaveTextContent('Priya Sharma');
    expect(details).toHaveTextContent('Requester · Information Technology');
    expect(details).toHaveTextContent('priya.sharma@example.com');
  });

  it('signs out, stays signed out after a reload, and signs in again', async () => {
    const { unmount } = renderControls();

    await userEvent.click(await screen.findByRole('button', { name: 'Sign out' }));
    expect(await screen.findByRole('heading', { name: 'You have signed out' })).toBeInTheDocument();
    expect(screen.queryByTestId('current')).not.toBeInTheDocument();

    unmount();
    renderControls();
    await userEvent.click(await screen.findByRole('button', { name: 'Sign in again' }));

    expect(await screen.findByTestId('current')).toHaveTextContent('Priya Sharma');
  });

  it('explains that the demo users are a prototype provision and lists them by role', async () => {
    renderControls();

    await userEvent.click(await screen.findByRole('button', { name: 'About demo users' }));
    const drawer = await screen.findByRole('dialog', { name: 'Demo users' });

    expect(drawer).toHaveTextContent('The user dropdown is provided only for the prototype');
    const roles = within(drawer).getByText('Finance').closest('div') as HTMLElement;
    expect(roles).toHaveTextContent('Neha Gupta (Finance)');
    expect(drawer).toHaveTextContent('Priya Sharma (Information Technology)');
  });
});
