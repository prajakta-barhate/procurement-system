import { randomUUID } from 'node:crypto';
import {
  type RequisitionInput,
  errorResponseSchema,
  paginatedSchema,
  requisitionDetailSchema,
  requisitionSummarySchema,
  todayIsoDate,
} from '@procurement/shared';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { createItem, createUser, createVendor } from './factories.js';

const app = createApp();
const page = paginatedSchema(requisitionSummarySchema);
const fieldErrorsSchema = z.object({ fieldErrors: z.record(z.string(), z.array(z.string())) });

const DAY_MS = 24 * 60 * 60 * 1000;
const inDays = (days: number) => todayIsoDate(new Date(Date.now() + days * DAY_MS));

function errorOf(body: unknown) {
  return errorResponseSchema.parse(body).error;
}
function fieldsWithErrors(body: unknown): string[] {
  return Object.keys(fieldErrorsSchema.parse(errorOf(body).details).fieldErrors).sort();
}

let requester: Awaited<ReturnType<typeof createUser>>;
let otherRequester: Awaited<ReturnType<typeof createUser>>;
let officer: string;
let paper: string;
let sugar: string;

beforeEach(async () => {
  requester = await createUser({ role: 'REQUESTER', name: 'Priya Test' });
  otherRequester = await createUser({ role: 'REQUESTER', name: 'Arjun Test' });
  officer = (await createUser({ role: 'PURCHASE_OFFICER' })).id;
  paper = (await createItem({ unitOfMeasure: 'REAM', estimatedUnitPrice: '285.00' })).id;
  sugar = (await createItem({ unitOfMeasure: 'KG', estimatedUnitPrice: '46.00' })).id;
});

const as = (userId: string) => ({ 'x-user-id': userId });

function input(overrides: Partial<RequisitionInput> = {}): RequisitionInput {
  return {
    requiredBy: inDays(10),
    justification: 'Supplies for the quarterly review',
    preferredVendorId: null,
    lines: [
      { itemId: paper, quantity: '3', estimatedUnitPrice: '285.00' },
      { itemId: sugar, quantity: '2.5', estimatedUnitPrice: '46.10' },
    ],
    ...overrides,
  };
}

async function create(userId: string, body: Partial<RequisitionInput> = {}) {
  const res = await request(app).post('/api/requisitions').set(as(userId)).send(input(body));
  expect(res.status).toBe(201);
  return requisitionDetailSchema.parse(res.body);
}

describe('POST /api/requisitions', () => {
  it('creates a numbered draft with server-computed totals and the requester’s department', async () => {
    const pr = await create(requester.id);

    expect(pr.number).toBe(`PR-${todayIsoDate().slice(0, 4)}-0001`);
    expect(pr.status).toBe('DRAFT');
    expect(pr.department.id).toBe(requester.departmentId);
    expect(pr.lines.map((line) => [line.quantity, line.lineTotal])).toEqual([
      ['3', '855.00'],
      ['2.5', '115.25'],
    ]);
    expect(pr.totalAmount).toBe('970.25');
    expect(pr.allowedActions).toEqual(['EDIT', 'SUBMIT', 'CANCEL']);
  });

  it('gives concurrent requisitions unique, consecutive numbers', async () => {
    const created = await Promise.all(Array.from({ length: 5 }, () => create(requester.id)));

    const numbers = created.map((pr) => Number(pr.number.slice(-4))).sort((a, b) => a - b);
    expect(numbers).toEqual([1, 2, 3, 4, 5]);
  });

  it('refuses a purchase officer with 403', async () => {
    const res = await request(app).post('/api/requisitions').set(as(officer)).send(input());
    expect(res.status).toBe(403);
  });

  it('rejects a past date and a fractional quantity for a counted unit (400)', async () => {
    const res = await request(app)
      .post('/api/requisitions')
      .set(as(requester.id))
      .send(
        input({
          requiredBy: inDays(-1),
          lines: [{ itemId: paper, quantity: '1.5', estimatedUnitPrice: '285.00' }],
        }),
      );

    expect(res.status).toBe(400);
    expect(fieldsWithErrors(res.body)).toEqual(['lines.0.quantity', 'requiredBy']);
  });

  it('rejects inactive or deleted items and an inactive vendor (409), and saves nothing', async () => {
    const inactiveItem = (await createItem({ status: 'INACTIVE' })).id;
    const deletedItem = (await createItem({ deletedAt: new Date() })).id;
    const inactiveVendor = (await createVendor({ status: 'INACTIVE' })).id;

    const res = await request(app)
      .post('/api/requisitions')
      .set(as(requester.id))
      .send(
        input({
          preferredVendorId: inactiveVendor,
          lines: [
            { itemId: inactiveItem, quantity: '1', estimatedUnitPrice: '10' },
            { itemId: deletedItem, quantity: '1', estimatedUnitPrice: '10' },
          ],
        }),
      );

    expect(res.status).toBe(409);
    expect(fieldsWithErrors(res.body)).toEqual([
      'lines.0.itemId',
      'lines.1.itemId',
      'preferredVendorId',
    ]);
    expect(await prisma.purchaseRequisition.count()).toBe(0);
  });

  it('does not use up a number when it fails', async () => {
    const inactiveItem = (await createItem({ status: 'INACTIVE' })).id;
    await request(app)
      .post('/api/requisitions')
      .set(as(requester.id))
      .send(input({ lines: [{ itemId: inactiveItem, quantity: '1', estimatedUnitPrice: '10' }] }));

    expect((await create(requester.id)).number.endsWith('-0001')).toBe(true);
  });
});

describe('GET /api/requisitions', () => {
  async function list(userId: string, query: Record<string, string> = {}) {
    const res = await request(app).get('/api/requisitions').query(query).set(as(userId));
    expect(res.status).toBe(200);
    return page.parse(res.body);
  }

  it('shows newest first with requester, department and line count', async () => {
    const first = await create(requester.id);
    const second = await create(otherRequester.id, { lines: [] });

    const result = await list(officer);

    expect(result.data.map((pr) => pr.id)).toEqual([second.id, first.id]);
    expect(result.data[1]).toMatchObject({ lineCount: 2, requester: { name: 'Priya Test' } });
  });

  it('filters by requester, status, department and search', async () => {
    const mine = await create(requester.id);
    const theirs = await create(otherRequester.id);
    await request(app).post(`/api/requisitions/${theirs.id}/submit`).set(as(otherRequester.id));

    expect((await list(officer, { requesterId: requester.id })).data.map((pr) => pr.id)).toEqual([
      mine.id,
    ]);
    expect(
      (await list(officer, { requesterId: `${requester.id},${otherRequester.id}` })).meta.total,
    ).toBe(2);
    expect((await list(officer, { status: 'DRAFT,SUBMITTED' })).meta.total).toBe(2);
    expect((await list(officer, { status: 'SUBMITTED' })).data.map((pr) => pr.id)).toEqual([
      theirs.id,
    ]);
    expect(
      (await list(officer, { departmentId: requester.departmentId })).data.map((pr) => pr.id),
    ).toEqual([mine.id]);
    expect((await list(officer, { search: 'arjun' })).data.map((pr) => pr.id)).toEqual([theirs.id]);
    expect((await list(officer, { search: mine.number })).data.map((pr) => pr.id)).toEqual([
      mine.id,
    ]);
  });

  it('filters by the date raised, inclusive', async () => {
    await create(requester.id);
    const today = todayIsoDate();

    expect((await list(officer, { from: today, to: today })).meta.total).toBe(1);
    expect((await list(officer, { from: inDays(1) })).meta.total).toBe(0);
    expect((await list(officer, { to: inDays(-1) })).meta.total).toBe(0);
  });

  it('sorts by total amount as a number', async () => {
    await create(requester.id, {
      lines: [{ itemId: paper, quantity: '1', estimatedUnitPrice: '9.50' }],
    });
    await create(requester.id, {
      lines: [{ itemId: paper, quantity: '1', estimatedUnitPrice: '100.00' }],
    });

    const result = await list(officer, { sortBy: 'totalAmount', sortOrder: 'asc' });
    expect(result.data.map((pr) => pr.totalAmount)).toEqual(['9.50', '100.00']);
  });
});

describe('GET /api/requisitions/:id', () => {
  it('shows lines with item details and no actions to someone else', async () => {
    const pr = await create(requester.id);

    const res = await request(app).get(`/api/requisitions/${pr.id}`).set(as(officer));

    const detail = requisitionDetailSchema.parse(res.body);
    expect(detail.lines[1]?.item).toMatchObject({ id: sugar, unitOfMeasure: 'KG' });
    expect(detail.allowedActions).toEqual([]);
  });

  it('returns 404 for an unknown requisition', async () => {
    const res = await request(app).get(`/api/requisitions/${randomUUID()}`).set(as(officer));
    expect(res.status).toBe(404);
  });
});

describe('PATCH /api/requisitions/:id', () => {
  it('replaces the lines and recomputes the total', async () => {
    const pr = await create(requester.id);

    const res = await request(app)
      .patch(`/api/requisitions/${pr.id}`)
      .set(as(requester.id))
      .send(input({ lines: [{ itemId: sugar, quantity: '10', estimatedUnitPrice: '46.00' }] }));

    expect(res.status).toBe(200);
    const updated = requisitionDetailSchema.parse(res.body);
    expect(updated.lines).toHaveLength(1);
    expect(updated.totalAmount).toBe('460.00');
    expect(await prisma.requisitionLine.count()).toBe(1);
  });

  it('refuses anyone but the requester (403)', async () => {
    const pr = await create(requester.id);
    const res = await request(app)
      .patch(`/api/requisitions/${pr.id}`)
      .set(as(otherRequester.id))
      .send(input());
    expect(res.status).toBe(403);
  });

  it('refuses edits once submitted (409 INVALID_TRANSITION)', async () => {
    const pr = await create(requester.id);
    await request(app).post(`/api/requisitions/${pr.id}/submit`).set(as(requester.id));

    const res = await request(app)
      .patch(`/api/requisitions/${pr.id}`)
      .set(as(requester.id))
      .send(input());

    expect(res.status).toBe(409);
    expect(errorOf(res.body).code).toBe('INVALID_TRANSITION');
  });
});

describe('POST /api/requisitions/:id/submit and /cancel', () => {
  it('submits a draft: status, time and actions change', async () => {
    const pr = await create(requester.id);

    const res = await request(app).post(`/api/requisitions/${pr.id}/submit`).set(as(requester.id));

    expect(res.status).toBe(200);
    const submitted = requisitionDetailSchema.parse(res.body);
    expect(submitted.status).toBe('SUBMITTED');
    expect(submitted.submittedAt).not.toBeNull();
    expect(submitted.allowedActions).toEqual([]);
  });

  it('needs at least one line to submit (409)', async () => {
    const pr = await create(requester.id, { lines: [] });
    const res = await request(app).post(`/api/requisitions/${pr.id}/submit`).set(as(requester.id));
    expect(res.status).toBe(409);
  });

  it('re-checks items on submit: one deactivated since saving is refused (409)', async () => {
    const pr = await create(requester.id);
    await prisma.item.update({ where: { id: paper }, data: { status: 'INACTIVE' } });

    const res = await request(app).post(`/api/requisitions/${pr.id}/submit`).set(as(requester.id));

    expect(res.status).toBe(409);
    expect(fieldsWithErrors(res.body)).toEqual(['lines.0.itemId']);
    expect(
      (await prisma.purchaseRequisition.findUniqueOrThrow({ where: { id: pr.id } })).status,
    ).toBe('DRAFT');
  });

  it('cancels a draft, after which nothing more is allowed (409 INVALID_TRANSITION)', async () => {
    const pr = await create(requester.id);

    const cancelled = await request(app)
      .post(`/api/requisitions/${pr.id}/cancel`)
      .set(as(requester.id));
    expect(requisitionDetailSchema.parse(cancelled.body).status).toBe('CANCELLED');

    for (const action of ['submit', 'cancel']) {
      const res = await request(app)
        .post(`/api/requisitions/${pr.id}/${action}`)
        .set(as(requester.id));
      expect(res.status).toBe(409);
      expect(errorOf(res.body)).toMatchObject({
        code: 'INVALID_TRANSITION',
        message: `${pr.number} is cancelled and cannot be ${action === 'submit' ? 'submitted' : 'cancelled'}`,
      });
    }
  });

  it('lets only the requester submit or cancel (403)', async () => {
    const pr = await create(requester.id);
    for (const action of ['submit', 'cancel']) {
      const res = await request(app)
        .post(`/api/requisitions/${pr.id}/${action}`)
        .set(as(otherRequester.id));
      expect(res.status).toBe(403);
    }
  });

  it('lets only one of two simultaneous submits win', async () => {
    const pr = await create(requester.id);

    const results = await Promise.all(
      [1, 2].map(() =>
        request(app).post(`/api/requisitions/${pr.id}/submit`).set(as(requester.id)),
      ),
    );

    expect(results.map((res) => res.status).sort()).toEqual([200, 409]);
  });
});
