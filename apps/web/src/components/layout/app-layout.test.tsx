import type { Role } from '@procurement/shared';
import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderPage } from '@/test/render';
import { AppLayout } from './app-layout';

function navLinks(role: Role) {
  renderPage(<AppLayout />, { role, path: '/', route: '/' });
  const nav = screen.getByRole('navigation', { name: 'Main' });
  return within(nav)
    .getAllByRole('link')
    .map((link) => link.textContent);
}

describe('AppLayout', () => {
  it.each([
    ['APPROVER_MANAGER', true],
    ['APPROVER_FINANCE', true],
    ['ADMIN', true],
    ['REQUESTER', false],
    ['PURCHASE_OFFICER', false],
  ] as const)('as %s shows Approvals: %s', (role, shown) => {
    expect(navLinks(role).includes('Approvals')).toBe(shown);
  });

  it('always shows the main sections', () => {
    expect(navLinks('REQUESTER')).toEqual([
      'Dashboard',
      'Vendors',
      'Items',
      'Requisitions',
      'Purchase orders',
    ]);
  });
});
