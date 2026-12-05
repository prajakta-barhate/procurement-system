import { z } from 'zod';
import { paymentTermsSchema, recordStatusSchema } from '../enums.js';
import { isValidGstin } from '../gstin.js';
import { listQuerySchema } from './list.js';

const emptyToUndefined = (value: unknown) => (value === '' ? undefined : value);

export const vendorCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9-]{3,20}$/, '3–20 letters, digits or hyphens');

export const gstinSchema = z
  .string()
  .trim()
  .toUpperCase()
  .refine(isValidGstin, 'Enter a valid 15-character GSTIN');

export const phoneSchema = z
  .string()
  .trim()
  .regex(/^\+?\d[\d\s-]{8,16}\d$/, 'Enter a phone number with 10–15 digits');

const vendorFieldsSchema = z.object({
  code: vendorCodeSchema,
  name: z.string().trim().min(2, 'At least 2 characters').max(120),
  contactPerson: z.string().trim().min(2, 'At least 2 characters').max(80),
  email: z.email('Enter a valid email address').trim().toLowerCase(),
  phone: phoneSchema,
  gstin: gstinSchema,
  address: z.string().trim().min(5, 'At least 5 characters').max(300),
  paymentTerms: paymentTermsSchema,
  status: recordStatusSchema,
});

/** Create: status may be omitted and defaults to ACTIVE. */
export const vendorInputSchema = vendorFieldsSchema.extend({
  status: recordStatusSchema.default('ACTIVE'),
});

/** Form/request shape before parsing (e.g. status may be omitted). */
export type VendorInputDraft = z.input<typeof vendorInputSchema>;
export type VendorInput = z.output<typeof vendorInputSchema>;

/** Update: any subset of fields; nothing is defaulted, so omitted fields stay unchanged. */
export const vendorUpdateSchema = vendorFieldsSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Send at least one field to change');
export type VendorUpdate = z.output<typeof vendorUpdateSchema>;

export const vendorSchema = z.object({
  id: z.uuid(),
  code: z.string(),
  name: z.string(),
  contactPerson: z.string(),
  email: z.string(),
  phone: z.string(),
  gstin: z.string(),
  address: z.string(),
  paymentTerms: paymentTermsSchema,
  status: recordStatusSchema,
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type Vendor = z.infer<typeof vendorSchema>;

export const VENDOR_SORT_FIELDS = ['name', 'code', 'createdAt', 'updatedAt'] as const;
export type VendorSortField = (typeof VENDOR_SORT_FIELDS)[number];

export const vendorListQuerySchema = listQuerySchema(VENDOR_SORT_FIELDS).extend({
  status: z.preprocess(emptyToUndefined, recordStatusSchema.optional()),
});
export type VendorListQuery = z.output<typeof vendorListQuerySchema>;
