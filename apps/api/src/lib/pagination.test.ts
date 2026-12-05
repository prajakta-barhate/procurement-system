import { describe, expect, it } from 'vitest';
import { pageMeta, toSkipTake } from './pagination.js';

describe('pagination', () => {
  it('turns page and pageSize into skip and take', () => {
    expect(toSkipTake({ page: 3, pageSize: 20 })).toEqual({ skip: 40, take: 20 });
  });

  it('rounds total pages up and never reports zero pages', () => {
    expect(pageMeta({ page: 1, pageSize: 20 }, 41).totalPages).toBe(3);
    expect(pageMeta({ page: 1, pageSize: 20 }, 0).totalPages).toBe(1);
  });
});
