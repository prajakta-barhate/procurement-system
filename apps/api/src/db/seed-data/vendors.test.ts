import { vendorInputSchema } from '@procurement/shared';
import { describe, expect, it } from 'vitest';
import { VENDORS } from './vendors.js';

describe('seed vendors', () => {
  it('has 15 vendors, 2 of them inactive', () => {
    expect(VENDORS).toHaveLength(15);
    expect(VENDORS.filter((v) => v.status === 'INACTIVE')).toHaveLength(2);
  });

  it('passes the same validation as user input, including the GSTIN check character', () => {
    for (const { id, ...vendor } of VENDORS) {
      expect(vendorInputSchema.safeParse(vendor).success, vendor.code).toBe(true);
    }
  });

  it('uses unique ids and codes', () => {
    expect(new Set(VENDORS.map((v) => v.id)).size).toBe(VENDORS.length);
    expect(new Set(VENDORS.map((v) => v.code)).size).toBe(VENDORS.length);
  });
});
