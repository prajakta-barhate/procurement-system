import { defineConfig, devices } from '@playwright/test';

// The smoke test drives a running app and adds records to its database. By default that is the
// production image (docker-compose.prod.yml, its own database), so demo data stays as seeded.
// E2E_BASE_URL points it elsewhere, e.g. http://localhost:5173 for the dev server.
const baseURL = process.env['E2E_BASE_URL'] ?? 'http://localhost:8080';

export default defineConfig({
  testDir: '.',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  // Every run shares one database and the dashboard counts, so runs go one at a time.
  workers: 1,
  forbidOnly: Boolean(process.env['CI']),
  retries: 0,
  reporter: process.env['CI'] ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
