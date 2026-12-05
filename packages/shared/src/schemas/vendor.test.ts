import { describe, expect, it } from 'vitest';
import { vendorInputSchema, vendorUpdateSchema } from './vendor.js';

const valid = {
  code: ' ven-001 ',
  name: 'Sahyadri Office Supplies',
  contactPerson: 'Meera Kulkarni',
  email: 'Sales@Example.com',
  phone: '+91 98200 12345',
  gstin: '27aapfu0939f1zv',
  address: 'Plot 12, MIDC, Pune 411019',
  paymentTerms: 'NET_30',
};

describe('vendorInputSchema', () => {
  it('normalises code, GSTIN and email and defaults status to ACTIVE', () => {
    expect(vendorInputSchema.parse(valid)).toMatchObject({
      code: 'VEN-001',
      gstin: '27AAPFU0939F1ZV',
      email: 'sales@example.com',
      status: 'ACTIVE',
    });
  });

  it.each([
    ['code', 'a b'],
    ['gstin', '27AAPFU0939F1ZW'],
    ['email', 'not-an-email'],
    ['phone', '12345'],
    ['paymentTerms', 'NET_90'],
    ['name', 'A'],
  ])('rejects an invalid %s', (field, value) => {
    const result = vendorInputSchema.safeParse({ ...valid, [field]: value });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual([field]);
  });
});

describe('vendorUpdateSchema', () => {
  it('accepts a single field', () => {
    expect(vendorUpdateSchema.parse({ status: 'INACTIVE' })).toEqual({ status: 'INACTIVE' });
  });

  it('does not default status, so a partial update leaves it unchanged', () => {
    expect(vendorUpdateSchema.parse({ name: 'New name' })).toEqual({ name: 'New name' });
  });

  it('rejects an empty update', () => {
    expect(vendorUpdateSchema.safeParse({}).success).toBe(false);
  });
});
