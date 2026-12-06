import { z } from 'zod';
import { recordStatusSchema, requisitionStatusSchema, unitOfMeasureSchema } from '../enums.js';
import { isoDateSchema } from '../dates.js';
import { moneySchema } from '../money.js';
import { quantityFitsUnit, quantitySchema } from '../quantity.js';
import { REQUISITION_USER_ACTIONS } from '../workflow/requisition.js';
import { emptyToUndefined } from './common.js';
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

export const requisitionDetailSchema = requisitionSummarySchema.extend({
  justification: z.string(),
  preferredVendor: vendorRefSchema.extend({ status: recordStatusSchema }).nullable(),
  lines: z.array(requisitionLineSchema),
  /** What the current user may do now. */
  allowedActions: z.array(z.enum(REQUISITION_USER_ACTIONS)),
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
  status: z.preprocess(emptyToUndefined, requisitionStatusSchema.optional()),
  departmentId: z.preprocess(emptyToUndefined, z.uuid().optional()),
  /** "true" shows only the current user's requisitions. */
  mine: z.preprocess(emptyToUndefined, z.literal('true').optional()),
  /** Raised on or after this date (India). */
  from: z.preprocess(emptyToUndefined, isoDateSchema.optional()),
  /** Raised on or before this date (India). */
  to: z.preprocess(emptyToUndefined, isoDateSchema.optional()),
});
export type RequisitionListQuery = z.output<typeof requisitionListQuerySchema>;
