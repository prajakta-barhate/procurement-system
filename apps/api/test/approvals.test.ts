import {
  type RequisitionDetail,
  approvalInboxItemSchema,
  errorResponseSchema,
  paginatedSchema,
  requisitionDetailSchema,
  todayIsoDate,
} from '@procurement/shared';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { createDepartment, createItem, createUser } from './factories.js';

const app = createApp();
const inboxPage = paginatedSchema(approvalInboxItemSchema);
const DAY_MS = 24 * 60 * 60 * 1000;
const as = (userId: string) => ({ 'x-user-id': userId });

type User = Awaited<ReturnType<typeof createUser>>;
let it_: string;
let ops: string;
let requester: User;
let opsRequester: User;
let manager: User;
let opsManager: User;
let finance: User;
let admin: User;
let itemId: string;

beforeEach(async () => {
  it_ = (await createDepartment({ code: 'IT', name: 'IT' })).id;
  ops = (await createDepartment({ code: 'OPS', name: 'Operations' })).id;
  requester = await createUser({ name: 'Priya', departmentId: it_ });
  opsRequester = await createUser({ name: 'Arjun', departmentId: ops });
  manager = await createUser({ role: 'APPROVER_MANAGER', departmentId: it_ });
  opsManager = await createUser({ role: 'APPROVER_MANAGER', departmentId: ops });
  finance = await createUser({ role: 'APPROVER_FINANCE', departmentId: ops });
  admin = await createUser({ role: 'ADMIN', departmentId: it_ });
  itemId = (await createItem({ unitOfMeasure: 'NOS' })).id;
});

function errorOf(body: unknown) {
  return errorResponseSchema.parse(body).error;
}

/** A submitted requisition whose total is exactly `total`. */
async function submitted(total: string, owner: User = requester): Promise<RequisitionDetail> {
  const created = await request(app)
    .post('/api/requisitions')
    .set(as(owner.id))
    .send({
      requiredBy: todayIsoDate(new Date(Date.now() + 10 * DAY_MS)),
      justification: 'Needed for the approval tests',
      preferredVendorId: null,
      lines: [{ itemId, quantity: '1', estimatedUnitPrice: total }],
    });
  const { id } = requisitionDetailSchema.parse(created.body);
  const res = await request(app).post(`/api/requisitions/${id}/submit`).set(as(owner.id));
  return requisitionDetailSchema.parse(res.body);
}

function act(id: string, action: 'approve' | 'reject', user: User, comment?: string) {
  return request(app)
    .post(`/api/requisitions/${id}/${action}`)
    .set(as(user.id))
    .send(comment === undefined ? {} : { comment });
}

async function actOk(id: string, action: 'approve' | 'reject', user: User, comment?: string) {
  const res = await act(id, action, user, comment);
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return requisitionDetailSchema.parse(res.body);
}

describe('approval threshold', () => {
  it('needs only the manager at exactly ₹50,000.00', async () => {
    const pr = await submitted('50000.00');
    expect(pr.needsFinanceApproval).toBe(false);

    const approved = await actOk(pr.id, 'approve', manager);

    expect(approved.status).toBe('APPROVED');
    expect(approved.approvedAt).not.toBeNull();
    expect(approved.history.map((h) => h.action)).toEqual(['SUBMIT', 'MANAGER_APPROVE']);
  });

  it('needs manager then finance at ₹50,000.01', async () => {
    const pr = await submitted('50000.01');
    expect(pr.needsFinanceApproval).toBe(true);

    const managerApproved = await actOk(pr.id, 'approve', manager, 'Within budget');
    expect(managerApproved.status).toBe('MANAGER_APPROVED');
    expect(managerApproved.approvedAt).toBeNull();

    const approved = await actOk(pr.id, 'approve', finance);
    expect(approved.status).toBe('APPROVED');
    expect(
      approved.history.map(({ action, fromStatus, toStatus, actor, comment }) => ({
        action,
        fromStatus,
        toStatus,
        actor: actor.id,
        comment,
      })),
    ).toEqual([
      {
        action: 'SUBMIT',
        fromStatus: 'DRAFT',
        toStatus: 'SUBMITTED',
        actor: requester.id,
        comment: null,
      },
      {
        action: 'MANAGER_APPROVE',
        fromStatus: 'SUBMITTED',
        toStatus: 'MANAGER_APPROVED',
        actor: manager.id,
        comment: 'Within budget',
      },
      {
        action: 'FINANCE_APPROVE',
        fromStatus: 'MANAGER_APPROVED',
        toStatus: 'APPROVED',
        actor: finance.id,
        comment: null,
      },
    ]);
  });
});

describe('who may approve', () => {
  it('shows approve and reject only to the approver of the current step', async () => {
    const pr = await submitted('60000');
    const actionsOf = async (user: User) =>
      requisitionDetailSchema.parse(
        (await request(app).get(`/api/requisitions/${pr.id}`).set(as(user.id))).body,
      ).allowedActions;

    expect(await actionsOf(manager)).toEqual(['APPROVE', 'REJECT']);
    expect(await actionsOf(opsManager)).toEqual([]);
    expect(await actionsOf(finance)).toEqual([]);
    expect(await actionsOf(requester)).toEqual([]);
  });

  it.each([
    ['a manager of another department', () => opsManager, /department/],
    ['finance at the manager step', () => finance, /approval step/],
  ])('refuses %s (403)', async (_who, user, message) => {
    const pr = await submitted('1000');
    const res = await act(pr.id, 'approve', user());
    expect(res.status).toBe(403);
    expect(errorOf(res.body).message).toMatch(message);
  });

  it('refuses a manager at the finance step (403)', async () => {
    const pr = await submitted('60000');
    await actOk(pr.id, 'approve', manager);
    expect((await act(pr.id, 'approve', manager)).status).toBe(403);
  });

  it('refuses requesters and purchase officers outright (403)', async () => {
    const pr = await submitted('1000');
    const officer = await createUser({ role: 'PURCHASE_OFFICER', departmentId: it_ });
    expect((await act(pr.id, 'approve', opsRequester)).status).toBe(403);
    expect((await act(pr.id, 'approve', officer)).status).toBe(403);
  });

  it('never lets anyone approve their own requisition, admins included (403)', async () => {
    const pr = await submitted('1000', admin);
    const res = await act(pr.id, 'approve', admin);
    expect(res.status).toBe(403);
    expect(errorOf(res.body).message).toMatch(/your own/);
  });

  it('lets an admin approve both steps for any department', async () => {
    const pr = await submitted('75000', opsRequester);
    expect((await actOk(pr.id, 'approve', admin)).status).toBe('MANAGER_APPROVED');
    expect((await actOk(pr.id, 'approve', admin)).status).toBe('APPROVED');
  });

  it('refuses to approve what is not waiting for approval (409)', async () => {
    const pr = await submitted('1000');
    await actOk(pr.id, 'approve', manager);
    const res = await act(pr.id, 'approve', manager);
    expect(res.status).toBe(409);
    expect(errorOf(res.body).code).toBe('INVALID_TRANSITION');
  });

  it('lets only one of two simultaneous approvals through', async () => {
    const pr = await submitted('1000');
    const results = await Promise.all([
      act(pr.id, 'approve', manager),
      act(pr.id, 'approve', admin),
    ]);
    expect(results.map((res) => res.status).sort()).toEqual([200, 409]);
    expect(await prisma.approvalAction.count({ where: { action: 'MANAGER_APPROVE' } })).toBe(1);
  });
});

describe('rejection and resubmission', () => {
  it.each([undefined, '', '  no '])('needs a reason to reject: %j → 400', async (comment) => {
    const pr = await submitted('1000');
    const res = await act(pr.id, 'reject', manager, comment);
    expect(res.status).toBe(400);
    expect(
      (await prisma.purchaseRequisition.findUniqueOrThrow({ where: { id: pr.id } })).status,
    ).toBe('SUBMITTED');
  });

  it('lets finance reject, then the requester edit and resubmit', async () => {
    const pr = await submitted('80000');
    await actOk(pr.id, 'approve', manager);
    const rejected = await actOk(pr.id, 'reject', finance, 'Split into two smaller orders');
    expect(rejected.status).toBe('REJECTED');
    expect(rejected.history.at(-1)?.comment).toBe('Split into two smaller orders');

    const owner = requisitionDetailSchema.parse(
      (await request(app).get(`/api/requisitions/${pr.id}`).set(as(requester.id))).body,
    );
    expect(owner.allowedActions).toEqual(['EDIT', 'SUBMIT']);
    const edited = await request(app)
      .patch(`/api/requisitions/${pr.id}`)
      .set(as(requester.id))
      .send({
        requiredBy: owner.requiredBy,
        justification: owner.justification,
        preferredVendorId: null,
        lines: [{ itemId, quantity: '1', estimatedUnitPrice: '40000' }],
      });
    expect(edited.status).toBe(200);

    const resubmitted = await request(app)
      .post(`/api/requisitions/${pr.id}/submit`)
      .set(as(requester.id));
    const detail = requisitionDetailSchema.parse(resubmitted.body);
    expect(detail.status).toBe('SUBMITTED');
    expect(detail.history.at(-1)?.action).toBe('RESUBMIT');
    // Below the threshold now, so the manager's approval is final.
    expect((await actOk(pr.id, 'approve', manager)).status).toBe('APPROVED');
  });
});

describe('GET /api/approvals/inbox', () => {
  async function inbox(user: User, query: Record<string, string> = {}) {
    const res = await request(app).get('/api/approvals/inbox').query(query).set(as(user.id));
    expect(res.status).toBe(200);
    return inboxPage.parse(res.body);
  }

  it('holds what each approver can act on, never their own', async () => {
    const itPr = await submitted('1000');
    const opsPr = await submitted('2000', opsRequester);
    const big = await submitted('90000', opsRequester);
    await actOk(big.id, 'approve', opsManager);
    const adminOwn = await submitted('3000', admin);

    const ids = async (user: User) => (await inbox(user)).data.map((pr) => pr.id).sort();

    expect(await ids(manager)).toEqual([itPr.id, adminOwn.id].sort());
    expect(await ids(opsManager)).toEqual([opsPr.id]);
    expect(await ids(finance)).toEqual([big.id]);
    expect(await ids(admin)).toEqual([itPr.id, opsPr.id, big.id].sort());
  });

  it('shows the oldest waiting first, with whole days waited', async () => {
    const recent = await submitted('1000');
    const old = await submitted('2000');
    await prisma.purchaseRequisition.update({
      where: { id: old.id },
      data: { statusChangedAt: new Date(Date.now() - 3 * DAY_MS) },
    });

    const page = await inbox(manager);

    expect(page.data.map((pr) => [pr.id, pr.ageDays])).toEqual([
      [old.id, 3],
      [recent.id, 0],
    ]);
  });

  it('filters by status, department and search', async () => {
    const itPr = await submitted('1000');
    const opsPr = await submitted('90000', opsRequester);
    await actOk(opsPr.id, 'approve', opsManager);

    expect((await inbox(admin, { status: 'MANAGER_APPROVED' })).data.map((p) => p.id)).toEqual([
      opsPr.id,
    ]);
    expect((await inbox(admin, { departmentId: it_ })).data.map((p) => p.id)).toEqual([itPr.id]);
    expect((await inbox(admin, { search: 'arjun' })).data.map((p) => p.id)).toEqual([opsPr.id]);
  });

  it('is only for approvers (403)', async () => {
    const res = await request(app).get('/api/approvals/inbox').set(as(requester.id));
    expect(res.status).toBe(403);
  });
});

describe('approval decision numbers', () => {
  it('numbers each approve and reject decision, in order, and nothing else', async () => {
    const pr = await submitted('60000.00');
    await actOk(pr.id, 'approve', manager);
    const approved = await actOk(pr.id, 'approve', finance);
    const other = await submitted('1000.00');
    const rejected = await actOk(other.id, 'reject', manager, 'Not needed this quarter');

    const year = new Date().getFullYear();
    expect(approved.history.map((h) => h.number)).toEqual([
      null,
      `APR-${year}-0001`,
      `APR-${year}-0002`,
    ]);
    expect(rejected.history.map((h) => h.number)).toEqual([null, `APR-${year}-0003`]);
  });
});

describe('next approvers', () => {
  it('names the department managers, then finance, never the requester or admins', async () => {
    const secondManager = await createUser({
      name: 'Sameer',
      role: 'APPROVER_MANAGER',
      departmentId: it_,
    });
    const pr = await submitted('60000.00');
    expect(pr.nextApprovers).toEqual({
      step: 'MANAGER',
      users: expect.arrayContaining([
        { id: manager.id, name: manager.name },
        { id: secondManager.id, name: 'Sameer' },
      ]) as unknown,
    });
    expect(pr.nextApprovers?.users).toHaveLength(2);

    const managerApproved = await actOk(pr.id, 'approve', manager);
    expect(managerApproved.nextApprovers).toEqual({
      step: 'FINANCE',
      users: [{ id: finance.id, name: finance.name }],
    });

    const approved = await actOk(pr.id, 'approve', finance);
    expect(approved.nextApprovers).toBeNull();
  });
});

describe('GET /api/approvals/rules', () => {
  it('tells anyone the finance threshold', async () => {
    const res = await request(app).get('/api/approvals/rules').set(as(requester.id));

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ financeThreshold: '50000.00' });
  });
});
