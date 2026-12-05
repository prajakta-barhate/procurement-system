import { execSync } from 'node:child_process';

// Brings the test database schema up to date once per run. Tests truncate data between cases.
export default function setup(): void {
  const databaseUrl = process.env['TEST_DATABASE_URL'];
  if (!databaseUrl) {
    throw new Error('TEST_DATABASE_URL is not set');
  }
  execSync('npx prisma migrate deploy', {
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: databaseUrl },
  });
}
