import type { Role, UserSummary } from '@procurement/shared';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse, mockFetch } from '@/test/fetch-mock';
import { renderPage } from '@/test/render';
import { ApprovalGuide } from './approval-guide';

const department = (code: string, name: string) => ({
  id: `0a5e4f0e-0001-4000-8000-00000000000${code === 'IT' ? 1 : code === 'HR' ? 5 : 4}`,
  code,
  name,
});
const IT = department('IT', 'Information Technology');
const HR = department('HR', 'Human Resources');
const FIN = department('FIN', 'Finance');

let next = 0;
function user(name: string, role: Role, dept = IT): UserSummary {
  next += 1;
  return {
    id: `0a5e4f0e-0002-4000-8000-${String(next).padStart(12, '0')}`,
    name,
    email: 'someone@example.com',
    role,
    department: dept,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ApprovalGuide', () => {
  it('explains the journey, the roles and who approves for each department', async () => {
    mockFetch(() => jsonResponse({ financeThreshold: '50000.00' }));
    renderPage(<ApprovalGuide />, {
      role: 'APPROVER_MANAGER',
      path: '/',
      route: '/',
      otherUsers: [
        user('Kavita Rao', 'APPROVER_MANAGER'),
        user('Sameer Kulkarni', 'APPROVER_MANAGER'),
        user('Karan Malhotra', 'REQUESTER', HR),
        user('Neha Gupta', 'APPROVER_FINANCE', FIN),
        user('Farhan Qureshi', 'APPROVER_FINANCE', FIN),
        user('Anita Desai', 'ADMIN', FIN),
      ],
    });

    await userEvent.click(screen.getByRole('button', { name: 'How approvals work' }));
    const drawer = await screen.findByRole('dialog', { name: 'How approvals work' });

    const journey = within(drawer).getByRole('list', { name: 'Approval journey' });
    expect(
      await within(journey).findByText(
        'Only when the total is above ₹50,000.00: it then waits for finance.',
      ),
    ).toBeInTheDocument();
    expect(
      within(drawer).getByText(
        'Approves or rejects submitted requisitions from their own department.',
      ),
    ).toBeInTheDocument();
    expect(within(drawer).getByText('Kavita Rao, Sameer Kulkarni')).toBeInTheDocument();
    // HR has a requester but no manager yet.
    expect(within(drawer).getByText('Human Resources managers')).toBeInTheDocument();
    expect(within(drawer).getByText('Nobody yet: an admin decides')).toBeInTheDocument();
    expect(within(drawer).getByText('Neha Gupta, Farhan Qureshi')).toBeInTheDocument();
    expect(within(drawer).getByText('Anita Desai')).toBeInTheDocument();

    await userEvent.click(within(drawer).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
