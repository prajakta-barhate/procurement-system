import {
  type PurchaseOrderDetail,
  errorResponseSchema,
  paginatedSchema,
  purchaseOrderDetailSchema,
  purchaseOrderSummarySchema,
  requisitionDetailSchema,
  todayIsoDate,
} from '@procurement/shared';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { createDepartment, createItem, createUser, createVendor } from './factories.js';

const app = createApp();
const DAY_MS = 24 * 60 * 60 * 1000;
const as = (userId: string) => ({ 'x-user-id': userId });
const listPage = paginatedSchema(purchaseOrderSummarySchema);
const year = new Date().getFullYear();

type User = Awaited<ReturnType<typeof createUser>>;
let requester: User;
let manager: User;
let officer: User;
let admin: User;
let vendorId: string;
let chairId: string;
let paperId: string;

beforeEach(async () => {
  const it_ = (await createDepartment({ code: 'IT', name: 'IT' })).id;
  requester = await createUser({ name: 'Priya', departmentId: it_ });
  manager = await createUser({ role: 'APPROVER_MANAGER', departmentId: it_ });
  officer = await createUser({ name: 'Vikram', role: 'PURCHASE_OFFICER', departmentId: it_ });
  admin = await createUser({ role: 'ADMIN', departmentId: it_ });
  vendorId = (await createVendor({ code: 'VEN-001', name: 'Acme Supplies' })).id;
  chairId = (await createItem({ code: 'ITM-001', name: 'Chair', unitOfMeasure: 'NOS' })).id;
  paperId = (await createItem({ code: 'ITM-002', name: 'Wire', unitOfMeasure: 'METRE' })).id;
});

function errorOf(body: unknown) {
  return errorResponseSchema.parse(body).error;
}

/** An APPROVED requisition (₹2,000 + ₹1,000, under the finance threshold). */
async function approvedRequisition() {
  const created = await request(app)
    .post('/api/requisitions')
    .set(as(requester.id))
    .send({
      requiredBy: todayIsoDate(new Date(Date.now() + 10 * DAY_MS)),
      justification: 'Chairs and wiring for the new room',
      preferredVendorId: vendorId,
      lines: [
        { itemId: chairId, quantity: '4', estimatedUnitPrice: '500.00' },
        { itemId: paperId, quantity: '10.5', estimatedUnitPrice: '100.00' },
      ],
    });
  const { id } = requisitionDetailSchema.parse(created.body);
  await request(app).post(`/api/requisitions/${id}/submit`).set(as(requester.id));
  const approved = await request(app)
    .post(`/api/requisitions/${id}/approve`)
    .set(as(manager.id))
    .send({});
  return requisitionDetailSchema.parse(approved.body);
}

function orderBody(pr: Awaited<ReturnType<typeof approvedRequisition>>, overrides = {}) {
  return {
    requisitionId: pr.id,
    vendorId,
    expectedDeliveryDate: todayIsoDate(new Date(Date.now() + 7 * DAY_MS)),
    notes: 'Deliver to gate 2',
    lines: pr.lines.map((line, index) => ({
      requisitionLineId: line.id,
      unitPrice: index === 0 ? '450.00' : line.estimatedUnitPrice,
    })),
    ...overrides,
  };
}

async function createOrder(user: User = officer): Promise<PurchaseOrderDetail> {
  const pr = await approvedRequisition();
  const res = await request(app).post('/api/purchase-orders').set(as(user.id)).send(orderBody(pr));
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return purchaseOrderDetailSchema.parse(res.body);
}

function receive(id: string, lines: { lineId: string; quantity: string }[], user: User = officer) {
  return request(app).post(`/api/purchase-orders/${id}/receive`).set(as(user.id)).send({ lines });
}

describe('POST /api/purchase-orders', () => {
  it('orders an approved requisition at the agreed prices and moves it to PO_CREATED', async () => {
    const po = await createOrder();

    expect(po).toMatchObject({
      number: `PO-${year}-0001`,
      status: 'ISSUED',
      vendor: { name: 'Acme Supplies' },
      createdBy: { name: 'Vikram' },
      notes: 'Deliver to gate 2',
      totalAmount: '2850.00',
      receivedPercent: 0,
      allowedActions: ['RECEIVE', 'CANCEL'],
    });
    expect(po.lines.map((l) => [l.item.name, l.quantity, l.unitPrice, l.lineTotal])).toEqual([
      ['Chair', '4', '450.00', '1800.00'],
      ['Wire', '10.5', '100.00', '1050.00'],
    ]);

    const pr = requisitionDetailSchema.parse(
      (await request(app).get(`/api/requisitions/${po.requisition.id}`).set(as(requester.id))).body,
    );
    expect(pr.status).toBe('PO_CREATED');
    expect(pr.purchaseOrders).toEqual([{ id: po.id, number: po.number, status: 'ISSUED' }]);
    expect(pr.history.at(-1)).toMatchObject({ action: 'PO_CREATE', actor: { name: 'Vikram' } });
  });

  it('numbers orders in sequence', async () => {
    await createOrder();
    const second = await createOrder(admin);
    expect(second.number).toBe(`PO-${year}-0002`);
  });

  it('refuses a requisition that is not approved (409) and other roles (403)', async () => {
    const pr = await approvedRequisition();
    const asRequester = await request(app)
      .post('/api/purchase-orders')
      .set(as(requester.id))
      .send(orderBody(pr));
    expect(asRequester.status).toBe(403);

    await request(app).post('/api/purchase-orders').set(as(officer.id)).send(orderBody(pr));
    const again = await request(app)
      .post('/api/purchase-orders')
      .set(as(officer.id))
      .send(orderBody(pr));
    expect(again.status).toBe(409);
    expect(errorOf(again.body).code).toBe('INVALID_TRANSITION');
  });

  it('refuses an inactive vendor and changes nothing (409)', async () => {
    const pr = await approvedRequisition();
    const inactive = await createVendor({ code: 'VEN-009', name: 'Old Co', status: 'INACTIVE' });

    const res = await request(app)
      .post('/api/purchase-orders')
      .set(as(officer.id))
      .send(orderBody(pr, { vendorId: inactive.id }));

    expect(res.status).toBe(409);
    expect(errorOf(res.body).message).toContain('Old Co is inactive');
    expect(await prisma.purchaseOrder.count()).toBe(0);
    const after = await prisma.purchaseRequisition.findUniqueOrThrow({ where: { id: pr.id } });
    expect(after.status).toBe('APPROVED');
  });

  it('rolls back everything, numbers included, when a line does not match (400)', async () => {
    const pr = await approvedRequisition();
    const res = await request(app)
      .post('/api/purchase-orders')
      .set(as(officer.id))
      .send(orderBody(pr, { lines: [{ requisitionLineId: pr.lines[0]?.id, unitPrice: '1.00' }] }));

    expect(res.status).toBe(400);
    expect(await prisma.purchaseOrder.count()).toBe(0);
    expect(
      (await prisma.purchaseRequisition.findUniqueOrThrow({ where: { id: pr.id } })).status,
    ).toBe('APPROVED');
    const next = await createOrder();
    expect(next.number).toBe(`PO-${year}-0001`);
  });

  it('refuses a delivery date in the past', async () => {
    const pr = await approvedRequisition();
    const res = await request(app)
      .post('/api/purchase-orders')
      .set(as(officer.id))
      .send(orderBody(pr, { expectedDeliveryDate: '2020-01-01' }));
    expect(res.status).toBe(400);
  });
});

describe('receiving goods', () => {
  it('moves to partly received, then received, with the received share', async () => {
    const po = await createOrder();
    const [chairs, wire] = po.lines;

    const partly = await receive(po.id, [{ lineId: chairs?.id ?? '', quantity: '4' }]);
    expect(partly.status).toBe(200);
    expect(purchaseOrderDetailSchema.parse(partly.body)).toMatchObject({
      status: 'PARTIALLY_RECEIVED',
      receivedPercent: 63,
      allowedActions: ['RECEIVE'],
    });

    const done = purchaseOrderDetailSchema.parse(
      (await receive(po.id, [{ lineId: wire?.id ?? '', quantity: '10.5' }])).body,
    );
    expect(done.status).toBe('RECEIVED');
    expect(done.receivedPercent).toBe(100);
    expect(done.receivedAt).not.toBeNull();
    expect(done.lines.map((l) => l.remainingQuantity)).toEqual(['0', '0']);
  });

  it('refuses more than is still to come, and fractions of counted units (400)', async () => {
    const po = await createOrder();
    const [chairs, wire] = po.lines;

    const over = await receive(po.id, [{ lineId: wire?.id ?? '', quantity: '11' }]);
    expect(over.status).toBe(400);
    expect(errorOf(over.body).details).toMatchObject({
      fieldErrors: { 'lines.0.quantity': ['Only 10.5 still to receive'] },
    });

    const fraction = await receive(po.id, [{ lineId: chairs?.id ?? '', quantity: '1.5' }]);
    expect(fraction.status).toBe(400);

    const unchanged = await prisma.purchaseOrderLine.findMany({
      where: { purchaseOrderId: po.id },
    });
    expect(unchanged.every((line) => line.receivedQuantity.isZero())).toBe(true);
  });

  it('never over-receives when two receipts arrive at once', async () => {
    const po = await createOrder();
    const chairs = po.lines[0]?.id ?? '';

    const results = await Promise.all([
      receive(po.id, [{ lineId: chairs, quantity: '3' }]),
      receive(po.id, [{ lineId: chairs, quantity: '3' }]),
    ]);

    expect(results.map((r) => r.status).sort()).toEqual([200, 400]);
    const line = await prisma.purchaseOrderLine.findUniqueOrThrow({ where: { id: chairs } });
    expect(line.receivedQuantity.toString()).toBe('3');
  });

  it('lets only purchasing receive, and nothing after it is received', async () => {
    const po = await createOrder();
    const lines = po.lines.map((l) => ({ lineId: l.id, quantity: l.quantity }));

    expect((await receive(po.id, lines, requester)).status).toBe(403);
    expect((await receive(po.id, lines)).status).toBe(200);
    const again = await receive(po.id, [{ lineId: po.lines[0]?.id ?? '', quantity: '1' }]);
    expect(again.status).toBe(409);
  });
});

describe('cancelling', () => {
  it('cancels an issued order with a reason', async () => {
    const po = await createOrder();
    const res = await request(app)
      .post(`/api/purchase-orders/${po.id}/cancel`)
      .set(as(officer.id))
      .send({ reason: 'Vendor cannot deliver this month' });

    expect(res.status).toBe(200);
    expect(purchaseOrderDetailSchema.parse(res.body)).toMatchObject({
      status: 'CANCELLED',
      cancelReason: 'Vendor cannot deliver this month',
      allowedActions: [],
    });
  });

  it('sends the requisition back to approved, so it can be ordered again', async () => {
    const po = await createOrder();
    await request(app)
      .post(`/api/purchase-orders/${po.id}/cancel`)
      .set(as(officer.id))
      .send({ reason: 'Vendor cannot deliver this month' })
      .expect(200);

    const prPath = `/api/requisitions/${po.requisition.id}`;
    const reopened = requisitionDetailSchema.parse(
      (await request(app).get(prPath).set(as(officer.id))).body,
    );
    expect(reopened).toMatchObject({
      status: 'APPROVED',
      allowedActions: ['CREATE_PO'],
      purchaseOrders: [{ id: po.id, status: 'CANCELLED' }],
    });
    expect(reopened.history.at(-1)).toMatchObject({
      action: 'PO_CANCEL',
      fromStatus: 'PO_CREATED',
      toStatus: 'APPROVED',
      comment: `${po.number} cancelled: Vendor cannot deliver this month`,
      actor: { name: 'Vikram' },
    });

    const again = await request(app)
      .post('/api/purchase-orders')
      .set(as(officer.id))
      .send(orderBody(reopened));
    expect(again.status, JSON.stringify(again.body)).toBe(201);
    const second = purchaseOrderDetailSchema.parse(again.body);
    expect(second.number).toBe(`PO-${year}-0002`);

    const ordered = requisitionDetailSchema.parse(
      (await request(app).get(prPath).set(as(officer.id))).body,
    );
    expect(ordered.status).toBe('PO_CREATED');
    expect(ordered.purchaseOrders.map((order) => order.status)).toEqual(['CANCELLED', 'ISSUED']);
  });

  it('refuses once goods have arrived (409) and without a reason (400)', async () => {
    const po = await createOrder();
    const noReason = await request(app)
      .post(`/api/purchase-orders/${po.id}/cancel`)
      .set(as(officer.id))
      .send({ reason: '' });
    expect(noReason.status).toBe(400);

    await receive(po.id, [{ lineId: po.lines[0]?.id ?? '', quantity: '1' }]);
    const late = await request(app)
      .post(`/api/purchase-orders/${po.id}/cancel`)
      .set(as(officer.id))
      .send({ reason: 'Changed our mind' });
    expect(late.status).toBe(409);
  });
});

describe('GET /api/purchase-orders', () => {
  it('lists, filters by status and searches by vendor or requisition number', async () => {
    const first = await createOrder();
    const second = await createOrder();
    await receive(second.id, [{ lineId: second.lines[0]?.id ?? '', quantity: '1' }]);

    const all = listPage.parse(
      (await request(app).get('/api/purchase-orders').set(as(requester.id))).body,
    );
    expect(all.data.map((po) => po.number)).toEqual([second.number, first.number]);
    expect(all.data[0]).toMatchObject({ department: { code: 'IT' }, lineCount: 2 });

    const issued = listPage.parse(
      (await request(app).get('/api/purchase-orders?status=ISSUED').set(as(requester.id))).body,
    );
    expect(issued.data.map((po) => po.number)).toEqual([first.number]);

    const byPr = listPage.parse(
      (
        await request(app)
          .get(`/api/purchase-orders?search=${first.requisition.number}`)
          .set(as(requester.id))
      ).body,
    );
    expect(byPr.data.map((po) => po.number)).toEqual([first.number]);
  });

  it('shows an order to anyone, without actions for other roles', async () => {
    const po = await createOrder();
    const res = await request(app).get(`/api/purchase-orders/${po.id}`).set(as(requester.id));
    expect(purchaseOrderDetailSchema.parse(res.body).allowedActions).toEqual([]);
    expect(
      (await request(app).get(`/api/purchase-orders/${requester.id}`).set(as(requester.id))).status,
    ).toBe(404);
  });
});
