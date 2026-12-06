import { type RequisitionStatus, todayIsoDate } from '@procurement/shared';
import type { Prisma } from '../../generated/prisma/client.js';
import { formatDocumentNumber } from '../../lib/document-number.js';
import { lineTotal, sumAmounts } from '../../lib/money.js';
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
}

// 9 requisitions (DRAFT 3, SUBMITTED 4, CANCELLED 2). Totals sit below, at (₹50,000.00)
// and above the finance threshold; each requester has a submitted one.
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
];

const DAY_MS = 24 * 60 * 60 * 1000;
const id = (n: number) => `0a5e4f0e-0005-4000-8000-${String(n).padStart(12, '0')}`;

function at<T>(list: readonly T[], position: number, what: string): T {
  const value = list[position - 1];
  if (!value) throw new Error(`Seed requisition references unknown ${what} ${position}`);
  return value;
}

function userNamed(name: Requester) {
  const user = USERS.find((u) => u.name === name);
  if (!user) throw new Error(`Seed requisition references unknown user ${name}`);
  return user;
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
        totalAmount: sumAmounts(lines.map((line) => line.lineTotal)),
        submittedAt: plan.status === 'SUBMITTED' ? new Date(createdAt.getTime() + DAY_MS) : null,
        createdAt,
        lines: { create: lines },
      },
    };
  });
}
