import { randomUUID } from 'node:crypto';
import { userSummarySchema } from '@procurement/shared';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { createApp } from '../src/app.js';
import { createUser } from './factories.js';

describe('GET /api/users', () => {
  it('lists users with their department, ordered by role then name', async () => {
    const requester = await createUser({ role: 'REQUESTER', name: 'Zara' });
    const admin = await createUser({ role: 'ADMIN', name: 'Anil' });

    const res = await request(createApp()).get('/api/users');

    expect(res.status).toBe(200);
    const users = z.array(userSummarySchema).parse(res.body);
    expect(users.map((u) => [u.id, u.role])).toEqual([
      [requester.id, 'REQUESTER'],
      [admin.id, 'ADMIN'],
    ]);
    expect(users[0]?.department.id).toBe(requester.departmentId);
  });

  it('returns an empty list when there are no users', async () => {
    const res = await request(createApp()).get('/api/users');

    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });
});

describe('GET /api/users/me', () => {
  it('returns the user named in x-user-id', async () => {
    const user = await createUser({ role: 'APPROVER_FINANCE' });

    const res = await request(createApp()).get('/api/users/me').set('x-user-id', user.id);

    expect(res.status).toBe(200);
    expect(res.body).toEqual(
      expect.objectContaining({ id: user.id, role: 'APPROVER_FINANCE', email: user.email }),
    );
  });

  it.each([
    ['missing', undefined, 'Missing x-user-id header'],
    ['not a UUID', 'abc', 'x-user-id is not a valid user id'],
  ])('returns 401 when the header is %s', async (_case, header, message) => {
    const req = request(createApp()).get('/api/users/me');
    const res = await (header === undefined ? req : req.set('x-user-id', header));

    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: { code: 'UNAUTHENTICATED', message } });
  });

  it('returns 401 for a well-formed id that matches no user', async () => {
    const res = await request(createApp()).get('/api/users/me').set('x-user-id', randomUUID());

    expect(res.status).toBe(401);
    expect(res.body).toMatchObject({ error: { code: 'UNAUTHENTICATED' } });
    expect(JSON.stringify(res.body)).toContain('No user with id');
  });
});
