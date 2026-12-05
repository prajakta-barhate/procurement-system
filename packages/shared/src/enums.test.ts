import { describe, expect, it } from 'vitest';
import { ROLE_LABELS, ROLES, roleSchema } from './enums.js';

describe('roles', () => {
  it('has a label for every role', () => {
    expect(Object.keys(ROLE_LABELS).sort()).toEqual([...ROLES].sort());
  });

  it('rejects an unknown role', () => {
    expect(roleSchema.safeParse('SUPERUSER').success).toBe(false);
  });
});
