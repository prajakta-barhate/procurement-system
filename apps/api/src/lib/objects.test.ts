import { describe, expect, it } from 'vitest';
import { withoutUndefined } from './objects.js';

describe('withoutUndefined', () => {
  it('drops undefined values but keeps null, false and empty strings', () => {
    expect(withoutUndefined({ a: 1, b: undefined, c: null, d: false, e: '' })).toEqual({
      a: 1,
      c: null,
      d: false,
      e: '',
    });
  });
});
