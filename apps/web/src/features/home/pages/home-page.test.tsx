import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse, mockFetch } from '@/test/fetch-mock';
import { renderPage } from '@/test/render';
import { HomePage } from './home-page';

function renderHome() {
  return renderPage(<HomePage />, { role: 'APPROVER_FINANCE', path: '/', route: '/' });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('HomePage', () => {
  it('greets the current user with their role and department', async () => {
    mockFetch(() => jsonResponse({ status: 'ok', database: 'up' }));
    renderHome();

    expect(
      await screen.findByRole('heading', { name: 'Welcome, Test APPROVER_FINANCE' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/acting as Finance in IT/)).toBeInTheDocument();
  });

  it('shows the database status', async () => {
    mockFetch(() => jsonResponse({ status: 'degraded', database: 'down' }));
    renderHome();

    expect(await screen.findByText('down')).toBeInTheDocument();
  });

  it('offers a retry when the status cannot be loaded', async () => {
    const fetchMock = mockFetch(() =>
      jsonResponse({ error: { code: 'INTERNAL_ERROR', message: 'Server unavailable' } }, 500),
    );
    renderHome();

    expect(await screen.findByRole('alert')).toHaveTextContent('System status unavailable');
    fetchMock.mockImplementation(() =>
      Promise.resolve(jsonResponse({ status: 'ok', database: 'up' })),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByText('up')).toBeInTheDocument();
  });
});
