import { z } from 'zod';
import {
  paymentTermsSchema,
  purchaseOrderStatusSchema,
  recordStatusSchema,
  unitOfMeasureSchema,
} from '../enums.js';
import { isoDateSchema } from '../dates.js';
import { moneySchema } from '../money.js';
import { quantitySchema } from '../quantity.js';
import { PURCHASE_ORDER_ACTIONS } from '../workflow/purchase-order.js';
import { emptyToUndefined, multiChoiceSchema } from './common.js';
import { listQuerySchema } from './list.js';

const notesSchema = z
  .string()
  .trim()
  .max(1000, 'At most 1000 characters')
  .transform((value) => value || null);

/**
 * Turning an approved requisition into an order: every requisition line is ordered, at
 * the price agreed with the vendor (the requisition's estimate by default).
 */
export const purchaseOrderCreateSchema = z.object({
  requisitionId: z.uuid({ error: 'Choose a requisition' }),
  vendorId: z.uuid({ error: 'Choose a vendor' }),
  /** Optional; empty means not agreed yet. */
  expectedDeliveryDate: z.preprocess(emptyToUndefined, isoDateSchema.nullable().optional()),
  notes: z.preprocess((value) => value ?? '', notesSchema),
  lines: z
    .array(z.object({ requisitionLineId: z.uuid(), unitPrice: moneySchema }))
    .min(1, 'The requisition has no lines'),
});
export type PurchaseOrderCreateInput = z.output<typeof purchaseOrderCreateSchema>;
export type PurchaseOrderCreateDraft = z.input<typeof purchaseOrderCreateSchema>;

/** Goods received now, per order line; lines left out (or 0) received nothing this time. */
export const purchaseOrderReceiveSchema = z.object({
  lines: z
    .array(z.object({ lineId: z.uuid(), quantity: quantitySchema }))
    .min(1, 'Enter what arrived on at least one line'),
});
export type PurchaseOrderReceiveInput = z.output<typeof purchaseOrderReceiveSchema>;

export const purchaseOrderCancelSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(5, 'Say why, in at least 5 characters')
    .max(1000, 'At most 1000 characters'),
});
export type PurchaseOrderCancelInput = z.output<typeof purchaseOrderCancelSchema>;

const refSchema = z.object({ id: z.uuid(), name: z.string() });
const codedRefSchema = refSchema.extend({ code: z.string() });

export const purchaseOrderSummarySchema = z.object({
  id: z.uuid(),
  number: z.string(),
  status: purchaseOrderStatusSchema,
  vendor: codedRefSchema,
  requisition: z.object({ id: z.uuid(), number: z.string() }),
  department: codedRefSchema,
  orderDate: isoDateSchema,
  expectedDeliveryDate: isoDateSchema.nullable(),
  totalAmount: moneySchema,
  lineCount: z.number().int(),
  /** Share of the ordered value received so far, 0–100. */
  receivedPercent: z.number().int().min(0).max(100),
  createdAt: z.iso.datetime(),
});
export type PurchaseOrderSummary = z.infer<typeof purchaseOrderSummarySchema>;

export const purchaseOrderLineSchema = z.object({
  id: z.uuid(),
  item: codedRefSchema.extend({ unitOfMeasure: unitOfMeasureSchema, status: recordStatusSchema }),
  quantity: z.string(),
  unitPrice: moneySchema,
  lineTotal: moneySchema,
  receivedQuantity: z.string(),
  /** Still to arrive. */
  remainingQuantity: z.string(),
});
export type PurchaseOrderLine = z.infer<typeof purchaseOrderLineSchema>;

export const purchaseOrderDetailSchema = purchaseOrderSummarySchema.extend({
  vendor: codedRefSchema.extend({
    status: recordStatusSchema,
    email: z.string(),
    phone: z.string(),
    gstin: z.string(),
    address: z.string(),
    paymentTerms: paymentTermsSchema,
  }),
  requisition: z.object({
    id: z.uuid(),
    number: z.string(),
    requester: refSchema,
    justification: z.string(),
  }),
  createdBy: refSchema,
  notes: z.string().nullable(),
  lines: z.array(purchaseOrderLineSchema),
  receivedAt: z.iso.datetime().nullable(),
  cancelledAt: z.iso.datetime().nullable(),
  cancelReason: z.string().nullable(),
  /** What the current user may do now. */
  allowedActions: z.array(z.enum(PURCHASE_ORDER_ACTIONS)),
});
export type PurchaseOrderDetail = z.infer<typeof purchaseOrderDetailSchema>;

export const PURCHASE_ORDER_SORT_FIELDS = [
  'orderDate',
  'number',
  'totalAmount',
  'expectedDeliveryDate',
] as const;
export type PurchaseOrderSortField = (typeof PURCHASE_ORDER_SORT_FIELDS)[number];

export const purchaseOrderListQuerySchema = listQuerySchema(PURCHASE_ORDER_SORT_FIELDS, {
  defaultSortOrder: 'desc',
}).extend({
  status: multiChoiceSchema(purchaseOrderStatusSchema),
  vendorId: multiChoiceSchema(z.uuid()),
  /** Ordered on or after this date (India). */
  from: z.preprocess(emptyToUndefined, isoDateSchema.optional()),
  /** Ordered on or before this date (India). */
  to: z.preprocess(emptyToUndefined, isoDateSchema.optional()),
});
export type PurchaseOrderListQuery = z.output<typeof purchaseOrderListQuerySchema>;
