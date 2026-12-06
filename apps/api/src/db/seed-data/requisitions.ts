import {
  type PurchaseOrderStatus,
  type RequisitionAction,
  type RequisitionActor,
  type RequisitionStatus,
  resolveRequisitionTransition,
  todayIsoDate,
} from '@procurement/shared';
import type { Prisma } from '../../generated/prisma/client.js';
import { lineTotal, sumAmounts } from '../../lib/money.js';
import { isAboveFinanceThreshold } from '../../modules/requisitions/requisition-workflow.js';
import { ITEMS } from './items.js';
import { USERS } from './foundation.js';
import { VENDORS } from './vendors.js';

type Requester = 'Priya Sharma' | 'Arjun Mehta' | 'Sneha Patil' | 'Karan Malhotra';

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
  /**
   * Which approver rejected it, and why. On a REJECTED plan it is the last step; on a
   * SUBMITTED plan the requester has since edited and resubmitted it.
   */
  rejection?: { by: 'MANAGER' | 'FINANCE'; comment: string };
  /**
   * For PO_CREATED: the order purchasing raised, and how far it has got. On an APPROVED
   * plan: an order that was cancelled, sending the requisition back to be ordered again.
   */
  order?: OrderPlan;
}

interface OrderPlan {
  status: PurchaseOrderStatus;
  /** 1-based position in the seed vendor list (an active vendor). */
  vendor: number;
  /**
   * Expected delivery in days from today, so open orders stay mostly due ahead whenever
   * the seed runs; negative for past deliveries (and the one overdue order).
   */
  dueInDays: number;
  cancelReason?: string;
}

// 19 hand-written requisitions: DRAFT 3, SUBMITTED 4, CANCELLED 2 (Step 5);
// MANAGER_APPROVED 3, APPROVED 3, REJECTED 2, SUBMITTED 2 more (Step 6: one above the
// finance threshold, one resubmitted after a rejection). Totals sit below, at (₹50,000.00)
// and above the threshold. QUEUE_PLANS below fill every approval inbox. History is
// replayed through the workflow table, one step a day after creation.
const STORY_PLANS: readonly RequisitionPlan[] = [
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
  {
    requester: 'Priya Sharma',
    status: 'SUBMITTED',
    createdDaysAgo: 4,
    requiredInDays: 25,
    justification: 'Laptop and two monitors for the new IT security analyst',
    preferredVendor: 1,
    lines: [
      [1, '1'],
      [2, '2'],
    ],
  },
  {
    requester: 'Arjun Mehta',
    status: 'SUBMITTED',
    createdDaysAgo: 16,
    requiredInDays: 22,
    justification: 'LED panel lights for the loading dock, revised to ten panels',
    preferredVendor: 6,
    lines: [[16, '10']],
    rejection: { by: 'MANAGER', comment: 'Quote ten panels, not twenty: bay 2 was relit in May' },
  },
];

type Template = readonly [
  justification: string,
  lines: RequisitionPlan['lines'],
  preferredVendor?: number,
];

// What each department asks for; the last two in each list are above the threshold.
const TEMPLATES: Record<Requester, readonly Template[]> = {
  'Priya Sharma': [
    ['Replacement keyboards and mice for the helpdesk', [[3, '8']]],
    ['Docking stations for the hot desks', [[4, '4']], 1],
    ['Spare monitors for the support floor', [[2, '3']], 1],
    [
      'Network cabling and extension boards for the training room',
      [
        [5, '120'],
        [17, '6'],
      ],
    ],
    ['UPS units for the network racks', [[20, '4']], 6],
    [
      'Laptop for the new business analyst',
      [
        [1, '1'],
        [3, '1'],
      ],
      1,
    ],
    [
      'Monitors and docks for the design team',
      [
        [2, '4'],
        [4, '3'],
      ],
      1,
    ],
  ],
  'Arjun Mehta': [
    ['LED panels for the packing area', [[16, '16']], 6],
    ['Ceiling fans for the dispatch bay', [[19, '8']], 6],
    [
      'Housekeeping restock for the warehouse',
      [
        [21, '20'],
        [23, '10'],
        [25, '4'],
      ],
    ],
    [
      'Extension boards and wiring for the workshop',
      [
        [17, '10'],
        [18, '200'],
      ],
      6,
    ],
    ['Visitor chairs for the plant reception', [[15, '6']], 4],
    ['Filing cabinets for the stores office', [[13, '4']], 4],
    ['Workstation desks for the planning team', [[12, '4']], 4],
  ],
  'Sneha Patil': [
    [
      'Stationery for the front office',
      [
        [6, '20'],
        [7, '5'],
        [9, '6'],
      ],
    ],
    ['Box files for the records room', [[10, '60']]],
    [
      'Pantry restock for the head office',
      [
        [26, '6'],
        [27, '4'],
        [28, '20'],
      ],
    ],
    [
      'Meeting table and chairs for the board room',
      [
        [14, '1'],
        [15, '8'],
      ],
      4,
    ],
    ['Ergonomic chairs for the administration team', [[11, '5']], 4],
  ],
  'Karan Malhotra': [
    [
      'Notebooks and pens for the induction kits',
      [
        [8, '40'],
        [7, '4'],
      ],
    ],
    ['Whiteboard markers for the training rooms', [[9, '10']]],
    [
      'Tissue and hand wash for the wellness room',
      [
        [24, '6'],
        [22, '10'],
      ],
    ],
    ['Laptops for the HR business partners', [[1, '2']], 1],
    ['Chairs for the HR meeting rooms', [[11, '4']], 4],
  ],
};

const ABOVE_THRESHOLD_TEMPLATES = 2;

const SITES = ['Pune office', 'Mumbai office', 'Bengaluru office'] as const;

/**
 * `count` requisitions from `requester`'s templates, waiting at `status`. Each round through
 * the templates moves to another site and scales the quantities, so no two read the same.
 */
function queue(
  requester: Requester,
  status: 'SUBMITTED' | 'MANAGER_APPROVED',
  count: number,
): RequisitionPlan[] {
  const all = TEMPLATES[requester];
  // Only the manager-approved queue (finance's) needs totals above the threshold.
  const templates = status === 'MANAGER_APPROVED' ? all.slice(-ABOVE_THRESHOLD_TEMPLATES) : all;
  return Array.from({ length: count }, (_, i) => {
    const round = Math.floor(i / templates.length);
    const template = templates[i % templates.length];
    if (!template) throw new Error(`No seed templates for ${requester}`);
    const [justification, lines, preferredVendor] = template;
    const plan: RequisitionPlan = {
      requester,
      status,
      createdDaysAgo: (status === 'SUBMITTED' ? 2 : 3) + ((i * 5 + round) % 26),
      requiredInDays: 10 + ((i * 7) % 36),
      justification: `${justification} (${SITES[round % SITES.length]})`,
      lines: lines.map(([item, quantity]) => [item, String(Number(quantity) * (round + 1))]),
    };
    return preferredVendor ? { ...plan, preferredVendor } : plan;
  });
}

// About 15 waiting for each approver: the IT and Operations managers, finance; fewer for
// Administration and HR, which only need enough to filter by department.
const QUEUE_PLANS: readonly RequisitionPlan[] = [
  ...queue('Priya Sharma', 'SUBMITTED', 12),
  ...queue('Arjun Mehta', 'SUBMITTED', 12),
  ...queue('Sneha Patil', 'SUBMITTED', 6),
  ...queue('Karan Malhotra', 'SUBMITTED', 6),
  ...queue('Priya Sharma', 'MANAGER_APPROVED', 3),
  ...queue('Arjun Mehta', 'MANAGER_APPROVED', 3),
  ...queue('Sneha Patil', 'MANAGER_APPROVED', 3),
  ...queue('Karan Malhotra', 'MANAGER_APPROVED', 3),
];

// Step 7: requisitions that purchasing has ordered, at every order status. Appended last so
// the earlier plans keep their fixed ids (the seed tops up existing databases).
const ORDER_PLANS: readonly RequisitionPlan[] = [
  {
    requester: 'Priya Sharma',
    status: 'PO_CREATED',
    createdDaysAgo: 30,
    requiredInDays: 8,
    justification: 'Laptop and dock for the new QA lead',
    preferredVendor: 2,
    lines: [
      [1, '1'],
      [4, '1'],
    ],
    order: { status: 'ISSUED', vendor: 2, dueInDays: 7 },
  },
  {
    requester: 'Arjun Mehta',
    status: 'PO_CREATED',
    createdDaysAgo: 22,
    requiredInDays: 12,
    justification: 'Ceiling fans for the loading bay',
    lines: [[19, '10']],
    order: { status: 'ISSUED', vendor: 5, dueInDays: 12 },
  },
  {
    requester: 'Sneha Patil',
    status: 'PO_CREATED',
    createdDaysAgo: 12,
    requiredInDays: 6,
    justification: 'Stationery for the quarter at the head office',
    lines: [
      [6, '30'],
      [7, '6'],
      [10, '40'],
    ],
    order: { status: 'ISSUED', vendor: 4, dueInDays: 5 },
  },
  {
    requester: 'Karan Malhotra',
    status: 'PO_CREATED',
    createdDaysAgo: 45,
    requiredInDays: 4,
    justification: 'Workstation desks and chairs for the HR bay',
    lines: [
      [12, '3'],
      [11, '3'],
    ],
    order: { status: 'PARTIALLY_RECEIVED', vendor: 3, dueInDays: 9 },
  },
  {
    requester: 'Priya Sharma',
    status: 'PO_CREATED',
    createdDaysAgo: 40,
    requiredInDays: 3,
    justification: 'Monitors and keyboards for the support desk',
    lines: [
      [2, '4'],
      [3, '4'],
    ],
    order: { status: 'PARTIALLY_RECEIVED', vendor: 2, dueInDays: -2 },
  },
  {
    requester: 'Arjun Mehta',
    status: 'PO_CREATED',
    createdDaysAgo: 60,
    requiredInDays: 2,
    justification: 'Housekeeping restock for the plant',
    lines: [
      [21, '30'],
      [23, '10'],
      [25, '3'],
    ],
    order: { status: 'RECEIVED', vendor: 10, dueInDays: -40 },
  },
  {
    requester: 'Sneha Patil',
    status: 'PO_CREATED',
    createdDaysAgo: 75,
    requiredInDays: 1,
    justification: 'Filing cabinets for the records room',
    lines: [[13, '3']],
    order: { status: 'RECEIVED', vendor: 3, dueInDays: -50 },
  },
  {
    requester: 'Arjun Mehta',
    status: 'APPROVED',
    createdDaysAgo: 35,
    requiredInDays: 9,
    justification: 'UPS units for the control room',
    lines: [[20, '3']],
    order: {
      status: 'CANCELLED',
      vendor: 5,
      dueInDays: -15,
      cancelReason: 'Vendor could not supply before the shutdown; reorder next quarter',
    },
  },
];

const PLANS: readonly RequisitionPlan[] = [...STORY_PLANS, ...QUEUE_PLANS, ...ORDER_PLANS];

const DAY_MS = 24 * 60 * 60 * 1000;
const id = (n: number) => `0a5e4f0e-0005-4000-8000-${String(n).padStart(12, '0')}`;
const lineId = (n: number, position: number) =>
  `0a5e4f0e-0006-4000-8000-${String(n * 100 + position).padStart(12, '0')}`;
const orderId = (n: number) => `0a5e4f0e-0008-4000-8000-${String(n).padStart(12, '0')}`;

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
function actionsFor(plan: RequisitionPlan, aboveThreshold: boolean) {
  const { status, rejection } = plan;
  const approvals: RequisitionAction[] = aboveThreshold ? ['APPROVE', 'APPROVE'] : ['APPROVE'];
  const rejected: RequisitionAction[] =
    rejection?.by === 'FINANCE' ? ['SUBMIT', 'APPROVE', 'REJECT'] : ['SUBMIT', 'REJECT'];
  const plans: Record<RequisitionStatus, RequisitionAction[]> = {
    DRAFT: [],
    SUBMITTED: rejection ? [...rejected, 'SUBMIT'] : ['SUBMIT'],
    CANCELLED: ['CANCEL'],
    MANAGER_APPROVED: ['SUBMIT', 'APPROVE'],
    // An approved plan with an order had it cancelled, which sent it back to approved.
    APPROVED: plan.order
      ? ['SUBMIT', ...approvals, 'CREATE_PO', 'REOPEN']
      : ['SUBMIT', ...approvals],
    REJECTED: rejected,
    PO_CREATED: ['SUBMIT', ...approvals, 'CREATE_PO'],
  };
  return plans[status];
}

// Decisions are spread across the approvers at each step, in turn.
const PURCHASE_OFFICER = 'Vikram Singh';
const FINANCE_APPROVERS = ['Neha Gupta', 'Farhan Qureshi'] as const;
const MANAGERS_OF: Record<string, readonly string[]> = {
  IT: ['Kavita Rao', 'Sameer Kulkarni'],
  OPS: ['Rohan Iyer', 'Meera Nair'],
  ADM: ['Deepak Joshi'],
  HR: ['Ritu Bansal'],
};

const inTurn = (names: readonly string[], n: number) => names[n % names.length] ?? '';

/**
 * Replays the plan through the shared transition table, one step a day after creation,
 * so the history, timestamps and status always agree with the real workflow.
 */
function replayHistory(plan: RequisitionPlan, n: number, createdAt: Date, aboveThreshold: boolean) {
  const requester = userNamed(plan.requester);
  const actorName: Record<RequisitionActor, string> = {
    OWNER: plan.requester,
    MANAGER: inTurn(MANAGERS_OF[requester.departmentCode] ?? [], n),
    FINANCE: inTurn(FINANCE_APPROVERS, n),
    PURCHASING: PURCHASE_OFFICER,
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

export type SeedHistoryEntry = Omit<Prisma.ApprovalActionUncheckedCreateInput, 'requisitionId'> & {
  createdAt: Date;
};

export interface SeedOrder {
  /** Everything but the number, which the seed allocates from the PO counter on insert. */
  data: Omit<Prisma.PurchaseOrderUncheckedCreateInput, 'number' | 'lines' | 'requisitionId'> & {
    id: string;
    orderDate: Date;
  };
  lines: Omit<Prisma.PurchaseOrderLineUncheckedCreateInput, 'purchaseOrderId'>[];
}

export interface SeedRequisition {
  /** Everything but the number, which the seed allocates from the PR counter on insert. */
  data: Omit<Prisma.PurchaseRequisitionUncheckedCreateInput, 'number' | 'history'> & {
    id: string;
    createdAt: Date;
  };
  history: SeedHistoryEntry[];
  order?: SeedOrder;
}

const RECEIPT_DAYS: Partial<Record<PurchaseOrderStatus, number>> = {
  PARTIALLY_RECEIVED: 3,
  RECEIVED: 5,
  // The day after ordering, when the requisition's history records it going back.
  CANCELLED: 1,
};

/**
 * The order for a PO_CREATED plan, dated by its PO_CREATE step: a partly received order
 * has its first line in, a received one everything; prices are the requisition's.
 */
function buildOrder(
  now: Date,
  plan: RequisitionPlan,
  n: number,
  lines: readonly {
    id: string;
    position: number;
    itemId: string;
    quantity: string;
    estimatedUnitPrice: string;
    lineTotal: Prisma.Decimal;
  }[],
  orderedAt: Date,
): SeedOrder | undefined {
  const order = plan.order;
  if (!order) return undefined;
  const changedAt = new Date(orderedAt.getTime() + (RECEIPT_DAYS[order.status] ?? 0) * DAY_MS);
  const orderDate = new Date(todayIsoDate(orderedAt));
  const due = new Date(todayIsoDate(new Date(now.getTime() + order.dueInDays * DAY_MS)));
  if (due < orderDate)
    throw new Error(`Seed order for "${plan.justification}" is due before it is placed`);
  const receivedOf = (position: number, quantity: string) => {
    if (order.status === 'RECEIVED') return quantity;
    return order.status === 'PARTIALLY_RECEIVED' && position === 0 ? quantity : '0';
  };
  return {
    data: {
      id: orderId(n),
      vendorId: at(VENDORS, order.vendor, 'vendor').id,
      createdById: userNamed(PURCHASE_OFFICER).id,
      status: order.status,
      orderDate,
      expectedDeliveryDate: due,
      totalAmount: sumAmounts(lines.map((line) => line.lineTotal)),
      notes: null,
      receivedAt: order.status === 'RECEIVED' ? changedAt : null,
      cancelledAt: order.status === 'CANCELLED' ? changedAt : null,
      cancelReason: order.cancelReason ?? null,
      statusChangedAt: changedAt,
      createdAt: orderedAt,
    },
    lines: lines.map((line) => ({
      requisitionLineId: line.id,
      itemId: line.itemId,
      position: line.position,
      quantity: line.quantity,
      unitPrice: line.estimatedUnitPrice,
      lineTotal: line.lineTotal,
      receivedQuantity: receivedOf(line.position, line.quantity),
    })),
  };
}

/**
 * The seed requisitions for "now", oldest first: dates are relative to today and totals use
 * the same money helpers as the API.
 */
export function buildSeedRequisitions(
  now: Date,
  departmentIdOf: (code: string) => string,
): SeedRequisition[] {
  const byAge = PLANS.map((plan, index) => ({ plan, n: index + 1 })).sort(
    (a, b) => b.plan.createdDaysAgo - a.plan.createdDaysAgo,
  );

  return byAge.map(({ plan, n }) => {
    const createdAt = new Date(now.getTime() - plan.createdDaysAgo * DAY_MS);

    const lines = plan.lines.map(([itemPosition, quantity, price], position) => {
      const item = at(ITEMS, itemPosition, 'item');
      const estimatedUnitPrice = price ?? item.estimatedUnitPrice;
      return {
        id: lineId(n, position),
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
      n,
      createdAt,
      isAboveFinanceThreshold(totalAmount),
    );

    const orderedAt = history.find((entry) => entry.action === 'PO_CREATE')?.createdAt;
    const order = orderedAt ? buildOrder(now, plan, n, lines, orderedAt) : undefined;

    return {
      history,
      ...(order && { order }),
      data: {
        id: id(n),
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
      },
    };
  });
}
