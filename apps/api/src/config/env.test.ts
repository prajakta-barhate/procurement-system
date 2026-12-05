import { describe, expect, it } from 'vitest';
import { parseEnv } from './env.js';

const databaseUrl = 'postgresql://user:pass@localhost:5432/db';

describe('parseEnv', () => {
  it('applies defaults when optional values are missing', () => {
    expect(parseEnv({ DATABASE_URL: databaseUrl })).toEqual({
      NODE_ENV: 'development',
      PORT: 3000,
      LOG_LEVEL: 'info',
      DATABASE_URL: databaseUrl,
    });
  });

  it('coerces PORT to a number', () => {
    expect(parseEnv({ DATABASE_URL: databaseUrl, PORT: '8080' }).PORT).toBe(8080);
  });

  it('fails fast when DATABASE_URL is missing', () => {
    expect(() => parseEnv({})).toThrow(/DATABASE_URL/);
  });

  it('rejects a non-Postgres DATABASE_URL', () => {
    expect(() => parseEnv({ DATABASE_URL: 'mysql://localhost/db' })).toThrow(/postgresql/);
  });
});
