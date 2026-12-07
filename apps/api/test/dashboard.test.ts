import {
  type DashboardSummary,
  dashboardSummarySchema,
  errorResponseSchema,
} from '@procurement/shared';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { seedDatabase } from '../src/db/seed-runner.js';
import { prisma } from '../src/lib/prisma.js';

const app = createApp();
const NOW = new Date('2026-12-06T06:00:00Z');

let userId: string;

beforeEach(async () => {
  await seedDatabase(prisma, NOW);
  userId = (await prisma.user.findFirstOrThrow({ where: { role: 'REQUESTER' } })).id;
});

async function summary(query: Record<string, string> = {}): Promise<DashboardSummary> {
  const res = await request(app)
    .get('/api/dashboard/summary')
    .query(query)
    .set('x-user-id', userId);
  expect(res.status).toBe(200);
  return dashboardSummarySchema.parse(res.body);
}

describe('GET /api/dashboard/summary', () => {
  it('counts the seeded requisitions and orders by status, in workflow order', async () => {
    const result = await summary();

    expect(result.requisitionsByStatus).toEqual([
      { status: 'DRAFT', count: 3, totalAmount: '169130.00' },
      { status: 'SUBMITTED', count: 42, totalAmount: '1675081.00' },
      { status: 'MANAGER_APPROVED', count: 15, totalAmount: '1591950.00' },
      { status: 'APPROVED', count: 4, totalAmount: '153800.00' },
      { status: 'REJECTED', count: 2, totalAmount: '79900.00' },
      { status: 'PO_CREATED', count: 7, totalAmount: '341740.00' },
      { status: 'CANCELLED', count: 2, totalAmount: '19410.00' },
    ]);
    expect(result.purchaseOrdersByStatus).toEqual([
      { status: 'ISSUED', count: 3, totalAmount: '131250.00' },
      { status: 'PARTIALLY_RECEIVED', count: 2, totalAmount: '154000.00' },
      { status: 'RECEIVED', count: 2, totalAmount: '56490.00' },
      { status: 'CANCELLED', count: 1, totalAmount: '21600.00' },
    ]);
  });

  it('sums what is pending at each stage, with the oldest first', async () => {
    const { awaitingApproval, approvedWithoutPo, openPurchaseOrders } = await summary();

    expect(awaitingApproval).toMatchObject({ count: 57, totalAmount: '3267031.00' });
    expect(awaitingApproval.oldest.map((pr) => pr.number)).toEqual([
      'PR-2026-0010',
      'PR-2026-0012',
      'PR-2026-0013',
      'PR-2026-0014',
      'PR-2026-0015',
    ]);
    const ages = awaitingApproval.oldest.map((pr) => pr.ageDays);
    expect(ages).toEqual([...ages].sort((a, b) => b - a));

    // Includes the requisition whose order was cancelled, back to be ordered again.
    expect(approvedWithoutPo).toMatchObject({ count: 4, totalAmount: '153800.00' });
    expect(approvedWithoutPo.oldest.map((pr) => pr.status)).toEqual([
      'APPROVED',
      'APPROVED',
      'APPROVED',
      'APPROVED',
    ]);

    expect(openPurchaseOrders).toMatchObject({
      count: 5,
      totalAmount: '285250.00',
      valueToReceive: '181350.00',
    });
    const due = openPurchaseOrders.oldest.map((po) => po.expectedDeliveryDate ?? '');
    expect(due).toEqual([...due].sort());
    for (const po of openPurchaseOrders.oldest) {
      expect(['ISSUED', 'PARTIALLY_RECEIVED']).toContain(po.status);
    }
  });

  it('narrows every figure to one department', async () => {
    const it_ = await prisma.department.findFirstOrThrow({ where: { code: 'RND' } });
    const result = await summary({ departmentId: it_.id });

    const all = await prisma.purchaseRequisition.groupBy({
      by: ['status'],
      where: { departmentId: it_.id },
      _count: { _all: true },
    });
    const expected = Object.fromEntries(all.map((group) => [group.status, group._count._all]));
    for (const row of result.requisitionsByStatus) {
      expect(row.count, row.status).toBe(expected[row.status] ?? 0);
    }
    const itOrders = await prisma.purchaseOrder.count({
      where: { requisition: { departmentId: it_.id } },
    });
    const orderCount = result.purchaseOrdersByStatus.reduce((sum, row) => sum + row.count, 0);
    expect(orderCount).toBe(itOrders);
    for (const pr of result.awaitingApproval.oldest) expect(pr.department.id).toBe(it_.id);
    for (const po of result.openPurchaseOrders.oldest) expect(po.department.id).toBe(it_.id);
  });

  it('counts requisitions raised and orders placed in the date range', async () => {
    const ordered = await prisma.purchaseOrder.findFirstOrThrow({
      where: { number: 'PO-2026-0001' },
      select: { orderDate: true },
    });
    const day = ordered.orderDate.toISOString().slice(0, 10);
    const result = await summary({ from: day, to: day });

    const orderCount = result.purchaseOrdersByStatus.reduce((sum, row) => sum + row.count, 0);
    expect(orderCount).toBe(
      await prisma.purchaseOrder.count({ where: { orderDate: ordered.orderDate } }),
    );

    const before = await summary({ to: '2020-01-01' });
    expect(before.requisitionsByStatus.every((row) => row.count === 0)).toBe(true);
    expect(before.purchaseOrdersByStatus.every((row) => row.totalAmount === '0.00')).toBe(true);
    expect(before.awaitingApproval).toEqual({ count: 0, totalAmount: '0.00', oldest: [] });
    expect(before.openPurchaseOrders.valueToReceive).toBe('0.00');
  });

  it('refuses an end date before the start date', async () => {
    const res = await request(app)
      .get('/api/dashboard/summary')
      .query({ from: '2026-12-02', to: '2026-12-01' })
      .set('x-user-id', userId);
    expect(res.status).toBe(400);
    expect(errorResponseSchema.parse(res.body).error.details).toMatchObject({
      fieldErrors: { to: ['Must be on or after the start date'] },
    });
  });

  it('needs a user', async () => {
    const res = await request(app).get('/api/dashboard/summary');
    expect(res.status).toBe(401);
  });
});
