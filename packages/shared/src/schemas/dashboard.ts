import { z } from 'zod';
import { isoDateSchema } from '../dates.js';
import { purchaseOrderStatusSchema, requisitionStatusSchema } from '../enums.js';
import { amountSchema } from '../money.js';
import { emptyToUndefined } from './common.js';
import { purchaseOrderSummarySchema } from './purchase-order.js';
import { approvalInboxItemSchema } from './requisition.js';

/** How many of the oldest pending documents each dashboard table shows. */
export const DASHBOARD_LIST_SIZE = 5;

/**
 * Dashboard filters: requisitions raised and orders placed in the date range (India,
 * both ends included), for one department. None given means everything.
 */
export const dashboardQuerySchema = z
  .object({
    from: z.preprocess(emptyToUndefined, isoDateSchema.optional()),
    to: z.preprocess(emptyToUndefined, isoDateSchema.optional()),
    departmentId: z.preprocess(emptyToUndefined, z.uuid().optional()),
  })
  .refine(({ from, to }) => !from || !to || from <= to, {
    path: ['to'],
    error: 'Must be on or after the start date',
  });
export type DashboardQuery = z.output<typeof dashboardQuerySchema>;

/** How many documents are in a status, and their value. */
const statusCountSchema = <T extends z.ZodType<string>>(status: T) =>
  z.object({ status, count: z.number().int().min(0), totalAmount: amountSchema });

const pendingSchema = <T extends z.ZodType>(row: T) =>
  z.object({
    count: z.number().int().min(0),
    totalAmount: amountSchema,
    /** The oldest few, oldest first. */
    oldest: z.array(row).max(DASHBOARD_LIST_SIZE),
  });

export const dashboardSummarySchema = z.object({
  /** Every requisition status in workflow order, zeros included. */
  requisitionsByStatus: z.array(statusCountSchema(requisitionStatusSchema)),
  /** Every purchase order status in workflow order, zeros included. */
  purchaseOrdersByStatus: z.array(statusCountSchema(purchaseOrderStatusSchema)),
  /** Submitted or manager approved: waiting for a decision. `ageDays` counts from then. */
  awaitingApproval: pendingSchema(approvalInboxItemSchema),
  /** Approved and not yet ordered. `ageDays` counts from the approval. */
  approvedWithoutPo: pendingSchema(approvalInboxItemSchema),
  /** Issued or partly received; the oldest expected delivery first (unagreed dates last). */
  openPurchaseOrders: pendingSchema(purchaseOrderSummarySchema).extend({
    /** Value of what open orders still have to deliver. */
    valueToReceive: amountSchema,
  }),
});
export type DashboardSummary = z.infer<typeof dashboardSummarySchema>;
