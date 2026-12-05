import { describe, expect, it } from 'vitest';
import { userIdHeaderSchema } from './auth.js';

describe('userIdHeaderSchema', () => {
  it('accepts a UUID', () => {
    expect(userIdHeaderSchema.safeParse('3f1c2a9e-6b1d-4c3e-9a2f-1b2c3d4e5f60').success).toBe(true);
  });

  it.each(['', 'abc', '123', 'not-a-uuid-at-all'])('rejects %j', (value) => {
    expect(userIdHeaderSchema.safeParse(value).success).toBe(false);
  });
});
