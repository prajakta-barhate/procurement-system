import {
  type RequisitionAction,
  type RequisitionActor,
  type RequisitionStatus,
  resolveRequisitionTransition,
  todayIsoDate,
} from '@procurement/shared';
import type { Prisma } from '../../generated/prisma/client.js';
import { formatDocumentNumber } from '../../lib/document-number.js';
import { lineTotal, sumAmounts } from '../../lib/money.js';
import { isAboveFinanceThreshold } from '../../modules/requisitions/requisition-workflow.js';
import { ITEMS } from './items.js';
import { USERS } from './foundation.js';
import { VENDORS } from './vendors.js';

type Requester = 'Priya Sharma' | 'Arjun Mehta';

interface RequisitionPlan {
  requester: Requester;
  status: RequisitionStatus;
  createdDaysAgo: number;
  /** Days from today; negative for old, closed requisitions. */
  requiredInDays: number;
  justification: string;
  /** 1-based position in the seed vendor list. */
  preferredVendor?: number;
  /** [1-based item position, quantity, optional estimated unit price (default: the item's)]. */
  lines: readonly [item: number, quantity: string, price?: string][];
  /** For REJECTED: which approver rejected it, and why. */
  rejection?: { by: 'MANAGER' | 'FINANCE'; comment: string };
}

// 17 requisitions: DRAFT 3, SUBMITTED 4, CANCELLED 2 (Step 5); MANAGER_APPROVED 3,
// APPROVED 3, REJECTED 2 (Step 6). Totals sit below, at (₹50,000.00) and above the
// finance threshold; each requester has a submitted one. History is replayed through the
// workflow table, one step a day after creation.
const PLANS: readonly RequisitionPlan[] = [
  {
    requester: 'Priya Sharma',
    status: 'DRAFT',
    createdDaysAgo: 2,
    requiredInDays: 30,
    justification: 'Laptops and docks for two developers joining in January',
    preferredVendor: 1,
    lines: [
      [1, '2'],
      [4, '2'],
    ],
  },
  {
    requester: 'Arjun Mehta',
    status: 'DRAFT',
    createdDaysAgo: 1,
    requiredInDays: 14,
    justification: 'Monthly housekeeping supplies for the plant office',
    lines: [
      [21, '12.5'],
      [23, '10'],
      [24, '6'],
    ],
  },
  {
    requester: 'Priya Sharma',
    status: 'DRAFT',
    createdDaysAgo: 5,
    requiredInDays: 10,
    justification: 'Stationery top-up for the IT helpdesk',
    lines: [
      [6, '20'],
      [7, '4'],
    ],
  },
  {
    requester: 'Priya Sharma',
    status: 'SUBMITTED',
    createdDaysAgo: 12,
    requiredInDays: 20,
    justification: 'Ergonomic chairs for the support team, at the negotiated price',
    preferredVendor: 4,
    lines: [[11, '4', '12500.00']],
  },
  {
    requester: 'Arjun Mehta',
    status: 'SUBMITTED',
    createdDaysAgo: 20,
    requiredInDays: 25,
    justification: 'Furnish the new operations meeting room',
    preferredVendor: 4,
    lines: [
      [14, '1'],
      [15, '8'],
    ],
  },
  {
    requester: 'Arjun Mehta',
    status: 'SUBMITTED',
    createdDaysAgo: 8,
    requiredInDays: 15,
    justification: 'Rewiring and lighting for warehouse bay 3',
    preferredVendor: 6,
    lines: [
      [18, '150.5'],
      [17, '10'],
      [16, '12'],
    ],
  },
  {
    requester: 'Priya Sharma',
    status: 'SUBMITTED',
    createdDaysAgo: 30,
    requiredInDays: 12,
    justification: 'Second monitors and keyboards for the analytics team',
    lines: [
      [2, '3'],
      [3, '3'],
    ],
  },
  {
    requester: 'Arjun Mehta',
    status: 'CANCELLED',
    createdDaysAgo: 60,
    requiredInDays: -30,
    justification: 'Pantry supplies for the quarterly review (event cancelled)',
    lines: [
      [26, '5'],
      [27, '2.5'],
      [28, '10'],
    ],
  },
  {
    requester: 'Priya Sharma',
    status: 'CANCELLED',
    createdDaysAgo: 85,
    requiredInDays: -60,
    justification: 'UPS units for the server room (covered by the landlord instead)',
    lines: [[20, '2']],
  },
  {
    requester: 'Priya Sharma',
    status: 'MANAGER_APPROVED',
    createdDaysAgo: 9,
    requiredInDays: 21,
    justification: 'Laptops for the two data engineers starting next month',
    preferredVendor: 1,
    lines: [[1, '2']],
  },
  {
    requester: 'Arjun Mehta',
    status: 'MANAGER_APPROVED',
    createdDaysAgo: 7,
    requiredInDays: 30,
    justification: 'Meeting table and visitor chairs for the plant conference room',
    preferredVendor: 4,
    lines: [
      [14, '1'],
      [15, '6'],
    ],
  },
  {
    requester: 'Priya Sharma',
    status: 'MANAGER_APPROVED',
    createdDaysAgo: 14,
    requiredInDays: 18,
    justification: 'Workstation desks for the new helpdesk bay',
    lines: [[12, '4']],
  },
  {
    requester: 'Arjun Mehta',
    status: 'APPROVED',
    createdDaysAgo: 25,
    requiredInDays: 9,
    justification: 'Replace the failing ceiling fans on the shop floor',
    preferredVendor: 6,
    lines: [[19, '6']],
  },
  {
    requester: 'Priya Sharma',
    status: 'APPROVED',
    createdDaysAgo: 40,
    requiredInDays: 5,
    justification: 'Laptop and dock for the new IT security lead',
    preferredVendor: 1,
    lines: [
      [1, '1'],
      [4, '1'],
    ],
  },
  {
    requester: 'Arjun Mehta',
    status: 'APPROVED',
    createdDaysAgo: 50,
    requiredInDays: 3,
    justification: 'Filing cabinets for the quality records room',
    lines: [[13, '2']],
  },
  {
    requester: 'Priya Sharma',
    status: 'REJECTED',
    createdDaysAgo: 18,
    requiredInDays: 16,
    justification: 'Monitors for the analytics team expansion',
    lines: [[2, '6']],
    rejection: {
      by: 'FINANCE',
      comment: 'Reuse the monitors freed up in the old analytics bay first',
    },
  },
  {
    requester: 'Arjun Mehta',
    status: 'REJECTED',
    createdDaysAgo: 10,
    requiredInDays: 20,
    justification: 'Pantry stock for the plant canteen',
    lines: [
      [26, '10'],
      [27, '5'],
    ],
    rejection: { by: 'MANAGER', comment: 'Current stock covers this month; raise it in January' },
  },
];

const DAY_MS = 24 * 60 * 60 * 1000;
const id = (n: number) => `0a5e4f0e-0005-4000-8000-${String(n).padStart(12, '0')}`;

function at<T>(list: readonly T[], position: number, what: string): T {
  const value = list[position - 1];
  if (!value) throw new Error(`Seed requisition references unknown ${what} ${position}`);
  return value;
}

function userNamed(name: string) {
  const user = USERS.find((u) => u.name === name);
  if (!user) throw new Error(`Seed requisition references unknown user ${name}`);
  return user;
}

/** The workflow actions that take a new requisition to the planned status. */
function actionsFor({ status, rejection }: RequisitionPlan, aboveThreshold: boolean) {
  const approvals: RequisitionAction[] = aboveThreshold ? ['APPROVE', 'APPROVE'] : ['APPROVE'];
  const plans: Record<RequisitionStatus, RequisitionAction[]> = {
    DRAFT: [],
    SUBMITTED: ['SUBMIT'],
    CANCELLED: ['CANCEL'],
    MANAGER_APPROVED: ['SUBMIT', 'APPROVE'],
    APPROVED: ['SUBMIT', ...approvals],
    REJECTED: rejection?.by === 'FINANCE' ? ['SUBMIT', 'APPROVE', 'REJECT'] : ['SUBMIT', 'REJECT'],
    PO_CREATED: [],
  };
  return plans[status];
}

const FINANCE_APPROVER = 'Neha Gupta';
const MANAGER_OF: Record<string, string> = { IT: 'Kavita Rao', OPS: 'Rohan Iyer' };

/**
 * Replays the plan through the shared transition table, one step a day after creation,
 * so the history, timestamps and status always agree with the real workflow.
 */
function replayHistory(plan: RequisitionPlan, createdAt: Date, aboveThreshold: boolean) {
  const requester = userNamed(plan.requester);
  const actorName: Record<RequisitionActor, string> = {
    OWNER: plan.requester,
    MANAGER: MANAGER_OF[requester.departmentCode] ?? '',
    FINANCE: FINANCE_APPROVER,
  };
  let status: RequisitionStatus = 'DRAFT';
  const history = actionsFor(plan, aboveThreshold).map((action, index) => {
    const transition = resolveRequisitionTransition(status, action, { aboveThreshold });
    if (!transition) throw new Error(`Seed plan cannot ${action} from ${status}`);
    const entry = {
      actorId: userNamed(actorName[transition.actor]).id,
      action: transition.record,
      fromStatus: status,
      toStatus: transition.to,
      comment: action === 'REJECT' ? (plan.rejection?.comment ?? null) : null,
      createdAt: new Date(createdAt.getTime() + (index + 1) * DAY_MS),
    };
    status = transition.to;
    return entry;
  });
  if (status !== plan.status) {
    throw new Error(`Seed plan for "${plan.justification}" ends ${status}, not ${plan.status}`);
  }
  const timeOf = (to: RequisitionStatus) =>
    history.findLast((entry) => entry.toStatus === to)?.createdAt ?? null;
  return {
    history,
    submittedAt: timeOf('SUBMITTED'),
    approvedAt: timeOf('APPROVED'),
    statusChangedAt: history.at(-1)?.createdAt ?? createdAt,
  };
}

export interface SeedRequisition {
  data: Prisma.PurchaseRequisitionUncheckedCreateInput;
  year: number;
}

/**
 * The seed requisitions for "now": dates are relative to today, numbers run per year in
 * creation order, and totals use the same money helpers as the API.
 */
export function buildSeedRequisitions(
  now: Date,
  departmentIdOf: (code: string) => string,
): SeedRequisition[] {
  const byAge = PLANS.map((plan, index) => ({ plan, n: index + 1 })).sort(
    (a, b) => b.plan.createdDaysAgo - a.plan.createdDaysAgo,
  );
  const counters = new Map<number, number>();

  return byAge.map(({ plan, n }) => {
    const createdAt = new Date(now.getTime() - plan.createdDaysAgo * DAY_MS);
    const year = Number(todayIsoDate(createdAt).slice(0, 4));
    const sequence = (counters.get(year) ?? 0) + 1;
    counters.set(year, sequence);

    const lines = plan.lines.map(([itemPosition, quantity, price], position) => {
      const item = at(ITEMS, itemPosition, 'item');
      const estimatedUnitPrice = price ?? item.estimatedUnitPrice;
      return {
        position,
        itemId: item.id,
        quantity,
        estimatedUnitPrice,
        lineTotal: lineTotal(quantity, estimatedUnitPrice),
      };
    });
    const requester = userNamed(plan.requester);
    const totalAmount = sumAmounts(lines.map((line) => line.lineTotal));
    const { history, ...timestamps } = replayHistory(
      plan,
      createdAt,
      isAboveFinanceThreshold(totalAmount),
    );

    return {
      year,
      data: {
        id: id(n),
        number: formatDocumentNumber('PR', year, sequence),
        requesterId: requester.id,
        departmentId: departmentIdOf(requester.departmentCode),
        requiredBy: new Date(todayIsoDate(new Date(now.getTime() + plan.requiredInDays * DAY_MS))),
        justification: plan.justification,
        preferredVendorId: plan.preferredVendor
          ? at(VENDORS, plan.preferredVendor, 'vendor').id
          : null,
        status: plan.status,
        totalAmount,
        ...timestamps,
        createdAt,
        lines: { create: lines },
        history: { create: history },
      },
    };
  });
}
