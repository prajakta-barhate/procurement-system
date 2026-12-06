import { randomUUID } from 'node:crypto';
import { errorResponseSchema, paginatedSchema, vendorSchema } from '@procurement/shared';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { createUser, createVendor, vendorInput } from './factories.js';

const vendorPage = paginatedSchema(vendorSchema);
const fieldErrorsSchema = z.object({ fieldErrors: z.record(z.string(), z.array(z.string())) });

function fieldsWithErrors(body: unknown): string[] {
  const { error } = errorResponseSchema.parse(body);
  return Object.keys(fieldErrorsSchema.parse(error.details).fieldErrors).sort();
}
const app = createApp();

let admin: string;
let officer: string;
let requester: string;

beforeEach(async () => {
  admin = (await createUser({ role: 'ADMIN' })).id;
  officer = (await createUser({ role: 'PURCHASE_OFFICER' })).id;
  requester = (await createUser({ role: 'REQUESTER' })).id;
});

const as = (userId: string) => ({ 'x-user-id': userId });

async function listVendors(query: Record<string, string> = {}) {
  const res = await request(app).get('/api/vendors').query(query).set(as(requester));
  expect(res.status).toBe(200);
  return vendorPage.parse(res.body);
}

describe('GET /api/vendors', () => {
  it('needs a user', async () => {
    expect((await request(app).get('/api/vendors')).status).toBe(401);
  });

  it('pages results and reports totals', async () => {
    for (let i = 0; i < 5; i += 1) await createVendor();

    const page = await listVendors({ page: '2', pageSize: '2', sortBy: 'code' });

    expect(page.meta).toEqual({ page: 2, pageSize: 2, total: 5, totalPages: 3 });
    expect(page.data).toHaveLength(2);
  });

  it('sorts by a whitelisted column in either direction', async () => {
    await createVendor({ name: 'Bravo' });
    await createVendor({ name: 'alpha' });
    await createVendor({ name: 'Charlie' });

    const asc = await listVendors({ sortBy: 'name', sortOrder: 'asc' });
    const desc = await listVendors({ sortBy: 'name', sortOrder: 'desc' });

    expect(asc.data.map((v) => v.name)).toEqual(['alpha', 'Bravo', 'Charlie']);
    expect(desc.data.map((v) => v.name)).toEqual(['Charlie', 'Bravo', 'alpha']);
  });

  it('searches name, code, contact and GSTIN without case sensitivity', async () => {
    await createVendor({ name: 'Kaveri Furniture' });
    await createVendor({ code: 'KAV-200', name: 'Other' });
    await createVendor({ name: 'Unrelated', contactPerson: 'Someone' });

    const page = await listVendors({ search: 'kav' });

    expect(page.data.map((v) => v.name).sort()).toEqual(['Kaveri Furniture', 'Other']);
  });

  it('filters by status', async () => {
    await createVendor({ status: 'ACTIVE' });
    const inactive = await createVendor({ status: 'INACTIVE' });

    const page = await listVendors({ status: 'INACTIVE' });

    expect(page.data.map((v) => v.id)).toEqual([inactive.id]);
    expect((await listVendors({ status: 'ACTIVE,INACTIVE' })).meta.total).toBe(2);
  });

  it('filters by several payment terms', async () => {
    const advance = await createVendor({ paymentTerms: 'ADVANCE' });
    const net15 = await createVendor({ paymentTerms: 'NET_15' });
    await createVendor({ paymentTerms: 'NET_60' });

    const page = await listVendors({ paymentTerms: 'ADVANCE,NET_15' });

    expect(page.data.map((v) => v.id).sort()).toEqual([advance.id, net15.id].sort());
  });

  it('leaves out deleted vendors', async () => {
    const kept = await createVendor();
    await createVendor({ deletedAt: new Date() });

    const page = await listVendors();

    expect(page.data.map((v) => v.id)).toEqual([kept.id]);
  });

  it.each([{ sortBy: 'gstin' }, { pageSize: '500' }, { status: 'ARCHIVED' }])(
    'rejects %j with 400',
    async (query) => {
      const res = await request(app).get('/api/vendors').query(query).set(as(requester));

      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });
    },
  );
});

describe('GET /api/vendors/:id', () => {
  it('returns the vendor without internal fields', async () => {
    const vendor = await createVendor();

    const res = await request(app).get(`/api/vendors/${vendor.id}`).set(as(requester));

    expect(res.status).toBe(200);
    expect(vendorSchema.strict().parse(res.body).id).toBe(vendor.id);
  });

  it('returns 404 for an unknown or deleted vendor', async () => {
    const deleted = await createVendor({ deletedAt: new Date() });

    for (const id of [randomUUID(), deleted.id]) {
      const res = await request(app).get(`/api/vendors/${id}`).set(as(requester));
      expect(res.status).toBe(404);
    }
  });

  it('returns 400 when the id is not a UUID', async () => {
    const res = await request(app).get('/api/vendors/abc').set(as(requester));

    expect(res.status).toBe(400);
  });
});

describe('POST /api/vendors', () => {
  it('lets a purchase officer create a vendor, normalising code, GSTIN and email', async () => {
    const res = await request(app)
      .post('/api/vendors')
      .set(as(officer))
      .send({ ...vendorInput({ code: 'new-01' }), gstin: '27aapfu0939f1zv', email: 'A@B.COM' });

    expect(res.status).toBe(201);
    expect(vendorSchema.parse(res.body)).toMatchObject({
      code: 'NEW-01',
      gstin: '27AAPFU0939F1ZV',
      email: 'a@b.com',
      status: 'ACTIVE',
    });
  });

  it('refuses a requester with 403', async () => {
    const res = await request(app).post('/api/vendors').set(as(requester)).send(vendorInput());

    expect(res.status).toBe(403);
    expect(res.body).toMatchObject({ error: { code: 'FORBIDDEN' } });
  });

  it('returns field errors for invalid input', async () => {
    const res = await request(app)
      .post('/api/vendors')
      .set(as(admin))
      .send({ ...vendorInput(), gstin: '27AAPFU0939F1ZW', email: 'nope' });

    expect(res.status).toBe(400);
    expect(fieldsWithErrors(res.body)).toEqual(['email', 'gstin']);
  });

  it('returns 409 with a field error when the code is taken, even by a deleted vendor', async () => {
    await createVendor({ code: 'DUP-01', deletedAt: new Date() });

    const res = await request(app)
      .post('/api/vendors')
      .set(as(admin))
      .send(vendorInput({ code: 'dup-01' }));

    expect(res.status).toBe(409);
    expect(res.body).toEqual({
      error: {
        code: 'CONFLICT',
        message: 'Vendor code DUP-01 is already in use',
        details: {
          formErrors: [],
          fieldErrors: { code: ['Vendor code DUP-01 is already in use'] },
        },
      },
    });
  });
});

describe('PATCH /api/vendors/:id', () => {
  it('changes only the fields sent', async () => {
    const vendor = await createVendor({ status: 'INACTIVE' });

    const res = await request(app)
      .patch(`/api/vendors/${vendor.id}`)
      .set(as(officer))
      .send({ name: 'Renamed' });

    expect(res.status).toBe(200);
    expect(vendorSchema.parse(res.body)).toMatchObject({
      name: 'Renamed',
      code: vendor.code,
      status: 'INACTIVE',
    });
  });

  it('returns 409 when changing to a code another vendor uses', async () => {
    await createVendor({ code: 'TAKEN-1' });
    const vendor = await createVendor();

    const res = await request(app)
      .patch(`/api/vendors/${vendor.id}`)
      .set(as(admin))
      .send({ code: 'TAKEN-1' });

    expect(res.status).toBe(409);
  });

  it('returns 400 for an empty change and 404 for a deleted vendor', async () => {
    const vendor = await createVendor();
    const deleted = await createVendor({ deletedAt: new Date() });

    const empty = await request(app).patch(`/api/vendors/${vendor.id}`).set(as(admin)).send({});
    const gone = await request(app)
      .patch(`/api/vendors/${deleted.id}`)
      .set(as(admin))
      .send({ name: 'X1' });

    expect(empty.status).toBe(400);
    expect(gone.status).toBe(404);
  });

  it('refuses a requester with 403', async () => {
    const vendor = await createVendor();

    const res = await request(app)
      .patch(`/api/vendors/${vendor.id}`)
      .set(as(requester))
      .send({ name: 'Nope' });

    expect(res.status).toBe(403);
  });
});

describe('DELETE /api/vendors/:id', () => {
  it('lets an admin soft-delete: the row stays but is hidden and inactive', async () => {
    const vendor = await createVendor();

    const res = await request(app).delete(`/api/vendors/${vendor.id}`).set(as(admin));

    expect(res.status).toBe(204);
    const row = await prisma.vendor.findUniqueOrThrow({ where: { id: vendor.id } });
    expect(row.deletedAt).not.toBeNull();
    expect(row.status).toBe('INACTIVE');
    expect((await listVendors()).data).toEqual([]);
  });

  it('refuses a purchase officer with 403', async () => {
    const vendor = await createVendor();

    const res = await request(app).delete(`/api/vendors/${vendor.id}`).set(as(officer));

    expect(res.status).toBe(403);
  });

  it('returns 404 the second time', async () => {
    const vendor = await createVendor();
    await request(app).delete(`/api/vendors/${vendor.id}`).set(as(admin));

    const res = await request(app).delete(`/api/vendors/${vendor.id}`).set(as(admin));

    expect(res.status).toBe(404);
  });
});
