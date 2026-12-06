import { z } from 'zod';
import {
  approvalActionTypeSchema,
  purchaseOrderStatusSchema,
  recordStatusSchema,
  requisitionStatusSchema,
  roleSchema,
  unitOfMeasureSchema,
} from '../enums.js';
import { isoDateSchema } from '../dates.js';
import { moneySchema } from '../money.js';
import { quantityFitsUnit, quantitySchema } from '../quantity.js';
import { REQUISITION_USER_ACTIONS } from '../workflow/requisition.js';
import { emptyToUndefined, multiChoiceSchema } from './common.js';
import { listQuerySchema } from './list.js';

export const MAX_REQUISITION_LINES = 50;

const lineInputSchema = z.object({
  itemId: z.uuid({ error: 'Choose an item' }),
  quantity: quantitySchema,
  estimatedUnitPrice: moneySchema,
});

/** Each item may appear on only one line; the error goes to the repeated line's item. */
function uniqueItems(lines: { itemId: string }[], ctx: z.RefinementCtx): void {
  const seen = new Set<string>();
  lines.forEach(({ itemId }, index) => {
    if (seen.has(itemId)) {
      ctx.addIssue({
        code: 'custom',
        path: [index, 'itemId'],
        message: 'This item is already on another line',
      });
    }
    seen.add(itemId);
  });
}

const requisitionFieldsSchema = z.object({
  requiredBy: isoDateSchema,
  justification: z
    .string()
    .trim()
    .min(10, 'Explain the need in at least 10 characters')
    .max(1000, 'At most 1000 characters'),
  /** Optional; an empty choice means "no preference". */
  preferredVendorId: z
    .union([z.uuid(), z.literal(''), z.null()])
    .transform((value) => value || null),
});

/** Create and edit (lines replace the existing ones). Drafts may have no lines yet. */
export const requisitionInputSchema = requisitionFieldsSchema.extend({
  lines: z
    .array(lineInputSchema)
    .max(MAX_REQUISITION_LINES, `At most ${MAX_REQUISITION_LINES} lines`)
    .superRefine(uniqueItems),
});
export type RequisitionInput = z.output<typeof requisitionInputSchema>;

/**
 * The web form: each line also carries the chosen item's unit, so a fractional quantity
 * for a counted unit is caught while typing. The unit is dropped before sending; the API
 * checks it again against the item itself.
 */
const lineFormSchema = lineInputSchema
  .extend({ unitOfMeasure: unitOfMeasureSchema.optional() })
  .superRefine((line, ctx) => {
    if (line.unitOfMeasure && !quantityFitsUnit(line.quantity, line.unitOfMeasure)) {
      ctx.addIssue({
        code: 'custom',
        path: ['quantity'],
        message: 'Whole numbers only for this unit',
      });
    }
  })
  .transform(({ unitOfMeasure: _unit, ...line }) => line);

export const requisitionFormSchema = requisitionFieldsSchema.extend({
  lines: z
    .array(lineFormSchema)
    .max(MAX_REQUISITION_LINES, `At most ${MAX_REQUISITION_LINES} lines`)
    .superRefine(uniqueItems),
});
export type RequisitionFormDraft = z.input<typeof requisitionFormSchema>;

const userRefSchema = z.object({ id: z.uuid(), name: z.string() });
const departmentRefSchema = z.object({ id: z.uuid(), code: z.string(), name: z.string() });
const vendorRefSchema = z.object({ id: z.uuid(), code: z.string(), name: z.string() });
const itemRefSchema = z.object({
  id: z.uuid(),
  code: z.string(),
  name: z.string(),
  unitOfMeasure: unitOfMeasureSchema,
  status: recordStatusSchema,
});

export const requisitionSummarySchema = z.object({
  id: z.uuid(),
  number: z.string(),
  status: requisitionStatusSchema,
  requester: userRefSchema,
  department: departmentRefSchema,
  requiredBy: isoDateSchema,
  /** Rupees with 2 decimals, computed by the server. */
  totalAmount: z.string(),
  lineCount: z.number().int(),
  preferredVendor: vendorRefSchema.nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  submittedAt: z.iso.datetime().nullable(),
  /** When the status last changed: how long it has waited in its current state. */
  statusChangedAt: z.iso.datetime(),
  approvedAt: z.iso.datetime().nullable(),
  /** The total is above the finance threshold: finance approves after the manager. */
  needsFinanceApproval: z.boolean(),
});
export type RequisitionSummary = z.infer<typeof requisitionSummarySchema>;

export const requisitionLineSchema = z.object({
  id: z.uuid(),
  item: itemRefSchema,
  quantity: z.string(),
  estimatedUnitPrice: z.string(),
  lineTotal: z.string(),
});
export type RequisitionLine = z.infer<typeof requisitionLineSchema>;

/** One status change in a requisition's history. */
export const approvalActionSchema = z.object({
  id: z.uuid(),
  /** The decision's own reference, e.g. "APR-2026-0007"; null for submit, cancel and so on. */
  number: z.string().nullable(),
  action: approvalActionTypeSchema,
  fromStatus: requisitionStatusSchema,
  toStatus: requisitionStatusSchema,
  actor: userRefSchema.extend({ role: roleSchema }),
  comment: z.string().nullable(),
  createdAt: z.iso.datetime(),
});
export type ApprovalAction = z.infer<typeof approvalActionSchema>;

export const requisitionDetailSchema = requisitionSummarySchema.extend({
  justification: z.string(),
  preferredVendor: vendorRefSchema.extend({ status: recordStatusSchema }).nullable(),
  lines: z.array(requisitionLineSchema),
  /** What the current user may do now. */
  allowedActions: z.array(z.enum(REQUISITION_USER_ACTIONS)),
  /** Status changes, oldest first. */
  history: z.array(approvalActionSchema),
  /**
   * Who approves next (or once submitted): the step and the people at it, admins aside.
   * Null when no approval is ahead.
   */
  nextApprovers: z
    .object({ step: z.enum(['MANAGER', 'FINANCE']), users: z.array(userRefSchema) })
    .nullable(),
  /**
   * The orders raised from it, oldest first. At most one is not cancelled: cancelling an
   * order sends the requisition back to approved, to be ordered again.
   */
  purchaseOrders: z.array(
    z.object({ id: z.uuid(), number: z.string(), status: purchaseOrderStatusSchema }),
  ),
});
export type RequisitionDetail = z.infer<typeof requisitionDetailSchema>;

export const REQUISITION_SORT_FIELDS = [
  'createdAt',
  'number',
  'requiredBy',
  'totalAmount',
  'updatedAt',
] as const;
export type RequisitionSortField = (typeof REQUISITION_SORT_FIELDS)[number];

export const requisitionListQuerySchema = listQuerySchema(REQUISITION_SORT_FIELDS, {
  defaultSortOrder: 'desc',
}).extend({
  status: multiChoiceSchema(requisitionStatusSchema),
  departmentId: multiChoiceSchema(z.uuid()),
  requesterId: multiChoiceSchema(z.uuid()),
  /** Raised on or after this date (India). */
  from: z.preprocess(emptyToUndefined, isoDateSchema.optional()),
  /** Raised on or before this date (India). */
  to: z.preprocess(emptyToUndefined, isoDateSchema.optional()),
});
export type RequisitionListQuery = z.output<typeof requisitionListQuerySchema>;

const commentSchema = z.string().trim().max(1000, 'At most 1000 characters');

/** Approving: a comment is optional. */
export const approveInputSchema = z.object({
  comment: commentSchema.optional().transform((value) => value || undefined),
});
export type ApproveInput = z.output<typeof approveInputSchema>;

/** Rejecting: the requester needs to know why. */
export const rejectInputSchema = z.object({
  comment: commentSchema.min(5, 'Tell the requester why, in at least 5 characters'),
});
export type RejectInput = z.output<typeof rejectInputSchema>;

/** A requisition waiting for the current user, with how long it has waited. */
export const approvalInboxItemSchema = requisitionSummarySchema.extend({
  /** Whole days (India) since it reached its current status. */
  ageDays: z.number().int().min(0),
});
export type ApprovalInboxItem = z.infer<typeof approvalInboxItemSchema>;

/** Oldest waiting first by default. */
export const APPROVAL_INBOX_SORT_FIELDS = [
  'statusChangedAt',
  'totalAmount',
  'requiredBy',
  'number',
] as const;
export type ApprovalInboxSortField = (typeof APPROVAL_INBOX_SORT_FIELDS)[number];

export const approvalInboxQuerySchema = listQuerySchema(APPROVAL_INBOX_SORT_FIELDS).extend({
  status: multiChoiceSchema(requisitionStatusSchema),
  departmentId: multiChoiceSchema(z.uuid()),
});
export type ApprovalInboxQuery = z.output<typeof approvalInboxQuerySchema>;

/** The approval rules the server applies, for the guide on the approvals page. */
export const approvalRulesSchema = z.object({
  /** Totals above this also need finance approval, after the manager. */
  financeThreshold: moneySchema,
});
export type ApprovalRules = z.infer<typeof approvalRulesSchema>;
