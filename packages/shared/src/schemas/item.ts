import { z } from 'zod';
import { itemCategorySchema, recordStatusSchema, unitOfMeasureSchema } from '../enums.js';
import { moneySchema } from '../money.js';
import { emptyToUndefined, recordCodeSchema } from './common.js';
import { listQuerySchema } from './list.js';

const itemFieldsSchema = z.object({
  code: recordCodeSchema,
  name: z.string().trim().min(2, 'At least 2 characters').max(120),
  description: z.string().trim().max(500, 'At most 500 characters'),
  category: itemCategorySchema,
  unitOfMeasure: unitOfMeasureSchema,
  estimatedUnitPrice: moneySchema,
  status: recordStatusSchema,
});

/** Create: description and status may be omitted. */
export const itemInputSchema = itemFieldsSchema.extend({
  description: itemFieldsSchema.shape.description.default(''),
  status: recordStatusSchema.default('ACTIVE'),
});

/** Form/request shape before parsing. */
export type ItemInputDraft = z.input<typeof itemInputSchema>;
export type ItemInput = z.output<typeof itemInputSchema>;

/** Update: any subset of fields; omitted fields stay unchanged. */
export const itemUpdateSchema = itemFieldsSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Send at least one field to change');
export type ItemUpdate = z.output<typeof itemUpdateSchema>;

export const itemSchema = z.object({
  id: z.uuid(),
  code: z.string(),
  name: z.string(),
  description: z.string(),
  category: itemCategorySchema,
  unitOfMeasure: unitOfMeasureSchema,
  /** Rupees with 2 decimals, e.g. "1250.00". */
  estimatedUnitPrice: z.string(),
  status: recordStatusSchema,
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type Item = z.infer<typeof itemSchema>;

// Not category: Postgres sorts enums in declaration order, not by label. Filter by it instead.
export const ITEM_SORT_FIELDS = [
  'name',
  'code',
  'estimatedUnitPrice',
  'createdAt',
  'updatedAt',
] as const;
export type ItemSortField = (typeof ITEM_SORT_FIELDS)[number];

export const itemListQuerySchema = listQuerySchema(ITEM_SORT_FIELDS).extend({
  status: z.preprocess(emptyToUndefined, recordStatusSchema.optional()),
  category: z.preprocess(emptyToUndefined, itemCategorySchema.optional()),
});
export type ItemListQuery = z.output<typeof itemListQuerySchema>;
