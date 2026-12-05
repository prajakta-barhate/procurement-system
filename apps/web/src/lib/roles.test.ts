import { describe, expect, it } from 'vitest';
import { describeRoles } from './roles';

describe('describeRoles', () => {
  it('joins role labels in plain English', () => {
    expect(describeRoles(['ADMIN'])).toBe('Admin');
    expect(describeRoles(['ADMIN', 'PURCHASE_OFFICER'])).toBe('Admin or Purchase officer');
    expect(describeRoles(['REQUESTER', 'APPROVER_MANAGER', 'ADMIN'])).toBe(
      'Requester, Manager or Admin',
    );
  });
});
