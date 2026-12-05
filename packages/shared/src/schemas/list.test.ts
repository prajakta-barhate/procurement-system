import { describe, expect, it } from 'vitest';
import { listQuerySchema } from './list.js';

const schema = listQuerySchema(['name', 'code']);

describe('listQuerySchema', () => {
  it('applies defaults', () => {
    expect(schema.parse({})).toEqual({ page: 1, pageSize: 20, sortBy: 'name', sortOrder: 'asc' });
  });

  it('coerces numbers from the query string and trims search', () => {
    expect(schema.parse({ page: '3', pageSize: '50', search: '  acme ' })).toMatchObject({
      page: 3,
      pageSize: 50,
      search: 'acme',
    });
  });

  it('treats an empty search as no search', () => {
    expect(schema.parse({ search: '' }).search).toBeUndefined();
  });

  it.each([
    [{ sortBy: 'password' }],
    [{ pageSize: '101' }],
    [{ page: '0' }],
    [{ sortOrder: 'sideways' }],
  ])('rejects %j', (query) => {
    expect(schema.safeParse(query).success).toBe(false);
  });
});
