import { randomUUID } from 'node:crypto';
import { errorResponseSchema, itemSchema, paginatedSchema } from '@procurement/shared';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { createItem, createUser, itemInput } from './factories.js';

const itemPage = paginatedSchema(itemSchema);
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

async function listItems(query: Record<string, string> = {}) {
  const res = await request(app).get('/api/items').query(query).set(as(requester));
  expect(res.status).toBe(200);
  return itemPage.parse(res.body);
}

describe('GET /api/items', () => {
  it('needs a user', async () => {
    expect((await request(app).get('/api/items')).status).toBe(401);
  });

  it('pages results and reports totals', async () => {
    for (let i = 0; i < 5; i += 1) await createItem();

    const page = await listItems({ page: '3', pageSize: '2', sortBy: 'code' });

    expect(page.meta).toEqual({ page: 3, pageSize: 2, total: 5, totalPages: 3 });
    expect(page.data).toHaveLength(1);
  });

  it('sorts prices as numbers, not text', async () => {
    await createItem({ name: 'Hundred', estimatedUnitPrice: '100.00' });
    await createItem({ name: 'Nine fifty', estimatedUnitPrice: '9.50' });
    await createItem({ name: 'Thousand', estimatedUnitPrice: '1000.00' });

    const page = await listItems({ sortBy: 'estimatedUnitPrice', sortOrder: 'desc' });

    expect(page.data.map((item) => item.estimatedUnitPrice)).toEqual(['1000.00', '100.00', '9.50']);
  });

  it('sorts names regardless of case', async () => {
    await createItem({ name: 'Bravo' });
    await createItem({ name: 'alpha' });

    const page = await listItems({ sortBy: 'name' });

    expect(page.data.map((item) => item.name)).toEqual(['alpha', 'Bravo']);
  });

  it('searches name, code and description without case sensitivity', async () => {
    await createItem({ name: 'Copier paper' });
    await createItem({ code: 'PAPER-02' });
    await createItem({ description: 'Recycled PAPER' });
    await createItem({ name: 'Stapler' });

    expect((await listItems({ search: 'paper' })).meta.total).toBe(3);
  });

  it('filters by category and status together', async () => {
    await createItem({ category: 'RAW_MATERIALS' });
    await createItem({ category: 'RAW_MATERIALS', status: 'INACTIVE' });
    await createItem({ category: 'MARKETING_MATERIALS' });

    const page = await listItems({ category: 'RAW_MATERIALS', status: 'ACTIVE' });

    expect(page.meta.total).toBe(1);
    expect(page.data[0]?.category).toBe('RAW_MATERIALS');
  });

  it('accepts several categories at once', async () => {
    await createItem({ category: 'RAW_MATERIALS' });
    await createItem({ category: 'MARKETING_MATERIALS' });
    await createItem({ category: 'PACKAGING' });

    const page = await listItems({ category: 'RAW_MATERIALS,MARKETING_MATERIALS' });

    expect(page.data.map((item) => item.category).sort()).toEqual([
      'MARKETING_MATERIALS',
      'RAW_MATERIALS',
    ]);
  });

  it('leaves out deleted items', async () => {
    await createItem();
    await createItem({ deletedAt: new Date() });

    expect((await listItems()).meta.total).toBe(1);
  });

  it('rejects an unknown category or sort field with 400', async () => {
    for (const query of [{ category: 'TOYS' }, { sortBy: 'deletedAt' }]) {
      const res = await request(app).get('/api/items').query(query).set(as(requester));
      expect(res.status).toBe(400);
    }
  });
});

describe('GET /api/items/:id', () => {
  it('returns the item with the price as a 2-decimal string and no internal fields', async () => {
    const created = await createItem({ estimatedUnitPrice: '1250.5' });

    const res = await request(app).get(`/api/items/${created.id}`).set(as(requester));

    expect(res.status).toBe(200);
    expect(itemSchema.parse(res.body).estimatedUnitPrice).toBe('1250.50');
    expect(res.body).not.toHaveProperty('deletedAt');
  });

  it('returns 404 for an unknown or deleted item', async () => {
    const deleted = await createItem({ deletedAt: new Date() });

    for (const id of [randomUUID(), deleted.id]) {
      const res = await request(app).get(`/api/items/${id}`).set(as(requester));
      expect(res.status).toBe(404);
    }
  });
});

describe('POST /api/items', () => {
  it('lets a purchase officer create an item, normalising the code', async () => {
    const res = await request(app)
      .post('/api/items')
      .set(as(officer))
      .send({ ...itemInput({ code: 'itm-new' }), description: undefined, status: undefined });

    expect(res.status).toBe(201);
    const item = itemSchema.parse(res.body);
    expect(item).toMatchObject({ code: 'ITM-NEW', description: '', status: 'ACTIVE' });
    expect(await prisma.item.count()).toBe(1);
  });

  it('refuses a requester with 403', async () => {
    const res = await request(app).post('/api/items').set(as(requester)).send(itemInput());
    expect(res.status).toBe(403);
  });

  it('returns field errors for invalid input, including a zero or float-like price', async () => {
    const res = await request(app)
      .post('/api/items')
      .set(as(officer))
      .send({ ...itemInput(), code: '', unitOfMeasure: 'GALLON', estimatedUnitPrice: '0' });

    expect(res.status).toBe(400);
    expect(fieldsWithErrors(res.body)).toEqual(['code', 'estimatedUnitPrice', 'unitOfMeasure']);

    const priceAsNumber = await request(app)
      .post('/api/items')
      .set(as(officer))
      .send({ ...itemInput(), estimatedUnitPrice: 100 });
    expect(fieldsWithErrors(priceAsNumber.body)).toEqual(['estimatedUnitPrice']);
  });

  it('returns 409 with a field error when the code is taken, even by a deleted item', async () => {
    await createItem({ code: 'DUP-01', deletedAt: new Date() });

    const res = await request(app)
      .post('/api/items')
      .set(as(officer))
      .send(itemInput({ code: 'dup-01' }));

    expect(res.status).toBe(409);
    expect(fieldsWithErrors(res.body)).toEqual(['code']);
  });
});

describe('PATCH /api/items/:id', () => {
  it('changes only the fields sent', async () => {
    const created = await createItem({ name: 'Old name', estimatedUnitPrice: '50.00' });

    const res = await request(app)
      .patch(`/api/items/${created.id}`)
      .set(as(admin))
      .send({ estimatedUnitPrice: '55.25' });

    expect(res.status).toBe(200);
    expect(itemSchema.parse(res.body)).toMatchObject({
      name: 'Old name',
      estimatedUnitPrice: '55.25',
      status: 'ACTIVE',
    });
  });

  it('returns 409 when changing to a code another item uses', async () => {
    await createItem({ code: 'TAKEN-1' });
    const other = await createItem();

    const res = await request(app)
      .patch(`/api/items/${other.id}`)
      .set(as(officer))
      .send({ code: 'TAKEN-1' });

    expect(res.status).toBe(409);
  });

  it('returns 400 for an empty change and 404 for a deleted item', async () => {
    const live = await createItem();
    const deleted = await createItem({ deletedAt: new Date() });

    expect(
      (await request(app).patch(`/api/items/${live.id}`).set(as(officer)).send({})).status,
    ).toBe(400);
    const gone = await request(app)
      .patch(`/api/items/${deleted.id}`)
      .set(as(officer))
      .send({ name: 'Back' });
    expect(gone.status).toBe(404);
  });

  it('refuses a requester with 403', async () => {
    const created = await createItem();
    const res = await request(app)
      .patch(`/api/items/${created.id}`)
      .set(as(requester))
      .send({ name: 'Nope' });
    expect(res.status).toBe(403);
  });
});

describe('DELETE /api/items/:id', () => {
  it('lets an admin soft-delete: the row stays but is hidden and inactive', async () => {
    const created = await createItem();

    const res = await request(app).delete(`/api/items/${created.id}`).set(as(admin));

    expect(res.status).toBe(204);
    const row = await prisma.item.findUniqueOrThrow({ where: { id: created.id } });
    expect(row.deletedAt).not.toBeNull();
    expect(row.status).toBe('INACTIVE');
  });

  it('refuses a purchase officer with 403', async () => {
    const created = await createItem();
    expect((await request(app).delete(`/api/items/${created.id}`).set(as(officer))).status).toBe(
      403,
    );
  });

  it('returns 404 the second time', async () => {
    const created = await createItem();
    await request(app).delete(`/api/items/${created.id}`).set(as(admin));

    expect((await request(app).delete(`/api/items/${created.id}`).set(as(admin))).status).toBe(404);
  });
});

describe('items table', () => {
  it('rejects a non-positive price even if validation were bypassed', async () => {
    await expect(createItem({ estimatedUnitPrice: '0.00' })).rejects.toThrow();
  });
});
