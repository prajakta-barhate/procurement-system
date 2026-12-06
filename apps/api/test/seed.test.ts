import { todayIsoDate } from '@procurement/shared';
import { describe, expect, it } from 'vitest';
import { seedDatabase } from '../src/db/seed-runner.js';
import { prisma } from '../src/lib/prisma.js';

const NOW = new Date('2026-12-06T06:00:00Z');
const DAY_MS = 24 * 60 * 60 * 1000;

const requisitions = () =>
  prisma.purchaseRequisition.findMany({
    orderBy: { number: 'asc' },
    select: {
      id: true,
      number: true,
      status: true,
      createdAt: true,
      statusChangedAt: true,
      history: { orderBy: { createdAt: 'asc' }, select: { action: true, createdAt: true } },
    },
  });

describe('seedDatabase', () => {
  it('fills an empty database, numbering requisitions oldest first', async () => {
    const result = await seedDatabase(prisma, NOW);

    expect(result).toMatchObject({ requisitionsAdded: 75, requisitionHistoriesAdded: 0 });
    const rows = await requisitions();
    expect(rows.map((row) => row.number)).toEqual(
      Array.from({ length: 75 }, (_, i) => `PR-2026-${String(i + 1).padStart(4, '0')}`),
    );
    const times = rows.map((row) => row.createdAt.getTime());
    expect(times).toEqual([...times].sort((a, b) => a - b));
    for (const row of rows.filter((r) => r.status !== 'DRAFT')) {
      expect(row.history.length, row.number).toBeGreaterThan(0);
      expect(row.statusChangedAt, row.number).toEqual(row.history.at(-1)?.createdAt);
    }
  });

  it('adds the ordered requisitions with their purchase orders', async () => {
    await seedDatabase(prisma, NOW);

    const orders = await prisma.purchaseOrder.findMany({
      orderBy: { number: 'asc' },
      select: {
        number: true,
        status: true,
        orderDate: true,
        totalAmount: true,
        vendor: { select: { status: true } },
        requisition: { select: { status: true, totalAmount: true } },
        lines: { select: { quantity: true, receivedQuantity: true } },
      },
    });
    const count = (status: string) => orders.filter((o) => o.status === status).length;
    expect(['ISSUED', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CANCELLED'].map(count)).toEqual([
      3, 2, 2, 1,
    ]);
    expect(orders.map((o) => o.number)).toEqual(
      Array.from({ length: 8 }, (_, i) => `PO-2026-${String(i + 1).padStart(4, '0')}`),
    );
    const dates = orders.map((o) => o.orderDate.getTime());
    expect(dates).toEqual([...dates].sort((a, b) => a - b));
    for (const order of orders) {
      expect(order.vendor.status, order.number).toBe('ACTIVE');
      // A cancelled order sent its requisition back to be ordered again.
      const prStatus = order.status === 'CANCELLED' ? 'APPROVED' : 'PO_CREATED';
      expect(order.requisition.status, order.number).toBe(prStatus);
      expect(order.totalAmount.equals(order.requisition.totalAmount), order.number).toBe(true);
      const received = order.lines.filter((l) => l.receivedQuantity.equals(l.quantity)).length;
      if (order.status === 'PARTIALLY_RECEIVED') {
        expect(received, order.number).toBeGreaterThan(0);
        expect(received, order.number).toBeLessThan(order.lines.length);
      } else {
        const expected = order.status === 'RECEIVED' ? order.lines.length : 0;
        expect(received, order.number).toBe(expected);
      }
    }
  });

  it('names the cancelled order in its requisition’s history', async () => {
    await seedDatabase(prisma, NOW);

    const order = await prisma.purchaseOrder.findFirstOrThrow({
      where: { status: 'CANCELLED' },
      select: {
        number: true,
        cancelReason: true,
        requisition: {
          select: {
            history: {
              orderBy: { createdAt: 'desc' },
              take: 1,
              select: { action: true, comment: true },
            },
          },
        },
      },
    });
    expect(order.requisition.history[0]).toEqual({
      action: 'PO_CANCEL',
      comment: `${order.number} cancelled: ${order.cancelReason ?? ''}`,
    });
  });

  it('dates open orders mostly ahead of today, with one overdue', async () => {
    await seedDatabase(prisma, NOW);

    const open = await prisma.purchaseOrder.findMany({
      where: { status: { in: ['ISSUED', 'PARTIALLY_RECEIVED'] } },
      select: { number: true, orderDate: true, expectedDeliveryDate: true },
    });
    const today = new Date(todayIsoDate(NOW));
    const overdue = open.filter((o) => o.expectedDeliveryDate && o.expectedDeliveryDate < today);
    expect(open).toHaveLength(5);
    expect(overdue).toHaveLength(1);
    for (const order of open) {
      expect(order.expectedDeliveryDate, order.number).not.toBeNull();
      expect(order.expectedDeliveryDate?.getTime(), order.number).toBeGreaterThanOrEqual(
        order.orderDate.getTime(),
      );
    }
  });

  it('numbers every approve and reject decision, oldest first', async () => {
    const result = await seedDatabase(prisma, NOW);

    const decisions = await prisma.approvalAction.findMany({
      where: { action: { in: ['MANAGER_APPROVE', 'FINANCE_APPROVE', 'REJECT'] } },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: { number: true },
    });
    expect(result.decisionsNumbered).toBe(decisions.length);
    expect(decisions.map((d) => d.number)).toEqual(
      decisions.map((_, i) => `APR-2026-${String(i + 1).padStart(4, '0')}`),
    );
    expect(
      await prisma.approvalAction.count({ where: { action: 'SUBMIT', number: { not: null } } }),
    ).toBe(0);
  });

  it('adds nothing on a second run', async () => {
    await seedDatabase(prisma, NOW);
    const before = await requisitions();

    const result = await seedDatabase(prisma, new Date(NOW.getTime() + DAY_MS));

    expect(result).toMatchObject({
      requisitionsAdded: 0,
      requisitionHistoriesAdded: 0,
      decisionsNumbered: 0,
    });
    expect(await requisitions()).toEqual(before);
  });

  it('adds missing seed requisitions after the ones people raised', async () => {
    await seedDatabase(prisma, NOW);
    const [missing] = await requisitions();
    await prisma.purchaseRequisition.delete({ where: { id: missing?.id ?? '' } });

    const result = await seedDatabase(prisma, NOW);

    expect(result.requisitionsAdded).toBe(1);
    const readded = await prisma.purchaseRequisition.findUniqueOrThrow({
      where: { id: missing?.id ?? '' },
    });
    expect(readded.number).toBe('PR-2026-0076');
  });

  it('backfills history on a seed requisition left without it, keeping its own dates', async () => {
    await seedDatabase(prisma, NOW);
    const target = (await requisitions()).find((row) => row.status === 'SUBMITTED');
    const id = target?.id ?? '';
    const createdAt = new Date(NOW.getTime() - 100 * DAY_MS);
    await prisma.approvalAction.deleteMany({ where: { requisitionId: id } });
    await prisma.purchaseRequisition.update({ where: { id }, data: { createdAt } });

    const result = await seedDatabase(prisma, NOW);

    expect(result).toMatchObject({ requisitionsAdded: 0, requisitionHistoriesAdded: 1 });
    const [row] = (await requisitions()).filter((r) => r.id === id);
    expect(row?.history.at(-1)?.action).toMatch(/SUBMIT$/);
    expect(row?.history[0]?.createdAt.getTime()).toBeGreaterThan(createdAt.getTime());
    expect(row?.statusChangedAt).toEqual(row?.history.at(-1)?.createdAt);
  });

  it('leaves a seed requisition alone once people have moved it on', async () => {
    await seedDatabase(prisma, NOW);
    const target = (await requisitions()).find((row) => row.status === 'SUBMITTED');
    const id = target?.id ?? '';
    await prisma.approvalAction.deleteMany({ where: { requisitionId: id } });
    await prisma.purchaseRequisition.update({ where: { id }, data: { status: 'APPROVED' } });

    const result = await seedDatabase(prisma, NOW);

    expect(result.requisitionHistoriesAdded).toBe(0);
    expect(await prisma.approvalAction.count({ where: { requisitionId: id } })).toBe(0);
  });
});
