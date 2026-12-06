import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import {
  requisitionFormSchema,
  requisitionInputSchema,
  approvalInboxQuerySchema,
  approveInputSchema,
  rejectInputSchema,
  requisitionListQuerySchema,
} from './requisition.js';

const ITEM_A = '0a5e4f0e-0004-4000-8000-000000000001';
const ITEM_B = '0a5e4f0e-0004-4000-8000-000000000002';

const valid = {
  requiredBy: '2026-12-20',
  justification: 'Laptops for two new joiners in IT',
  preferredVendorId: '',
  lines: [{ itemId: ITEM_A, quantity: '2', estimatedUnitPrice: '68500.00' }],
};

function errorPaths(result: { success: boolean; error?: z.ZodError }): string[] {
  return (result.error?.issues ?? []).map((issue) => issue.path.join('.'));
}

describe('requisitionInputSchema', () => {
  it('turns an empty vendor choice into null', () => {
    expect(requisitionInputSchema.parse(valid).preferredVendorId).toBeNull();
  });

  it('allows a draft without lines', () => {
    expect(requisitionInputSchema.safeParse({ ...valid, lines: [] }).success).toBe(true);
  });

  it('points each line error at its line and field', () => {
    const result = requisitionInputSchema.safeParse({
      ...valid,
      lines: [
        { itemId: ITEM_A, quantity: '0', estimatedUnitPrice: '10' },
        { itemId: 'nope', quantity: '1', estimatedUnitPrice: '1.234' },
      ],
    });
    expect(errorPaths(result)).toEqual([
      'lines.0.quantity',
      'lines.1.itemId',
      'lines.1.estimatedUnitPrice',
    ]);
  });

  it('refuses the same item on two lines', () => {
    const line = { itemId: ITEM_B, quantity: '1', estimatedUnitPrice: '10' };
    expect(errorPaths(requisitionInputSchema.safeParse({ ...valid, lines: [line, line] }))).toEqual(
      ['lines.1.itemId'],
    );
  });

  it('needs a date and a real justification', () => {
    const result = requisitionInputSchema.safeParse({
      ...valid,
      requiredBy: '20-12-2026',
      justification: 'need',
    });
    expect(errorPaths(result)).toEqual(['requiredBy', 'justification']);
  });
});

describe('requisitionFormSchema', () => {
  it('flags a fractional quantity for a counted unit and drops the unit from the output', () => {
    const fractional = requisitionFormSchema.safeParse({
      ...valid,
      lines: [{ ...valid.lines[0], quantity: '1.5', unitOfMeasure: 'NOS' }],
    });
    expect(errorPaths(fractional)).toEqual(['lines.0.quantity']);

    const measured = requisitionFormSchema.parse({
      ...valid,
      lines: [{ ...valid.lines[0], quantity: '1.5', unitOfMeasure: 'KG' }],
    });
    expect(measured.lines[0]).toEqual({
      itemId: ITEM_A,
      quantity: '1.5',
      estimatedUnitPrice: '68500.00',
    });
  });
});

describe('requisitionListQuerySchema', () => {
  it('shows the newest first by default and reads the filters', () => {
    expect(
      requisitionListQuerySchema.parse({ status: 'DRAFT,SUBMITTED', from: '2026-12-01' }),
    ).toMatchObject({
      sortBy: 'createdAt',
      sortOrder: 'desc',
      status: ['DRAFT', 'SUBMITTED'],
      from: '2026-12-01',
    });
  });

  it('ignores empty filters and rejects bad ones', () => {
    expect(requisitionListQuerySchema.parse({ departmentId: '', requesterId: ',' })).toMatchObject({
      departmentId: undefined,
      requesterId: undefined,
    });
    expect(requisitionListQuerySchema.safeParse({ requesterId: 'me' }).success).toBe(false);
  });
});

describe('approval decisions', () => {
  it('needs a reason to reject', () => {
    expect(rejectInputSchema.safeParse({ comment: '  no ' }).success).toBe(false);
    expect(rejectInputSchema.parse({ comment: ' Over budget ' })).toEqual({
      comment: 'Over budget',
    });
  });

  it('takes an optional comment to approve', () => {
    expect(approveInputSchema.parse({})).toEqual({ comment: undefined });
    expect(approveInputSchema.parse({ comment: '  ' })).toEqual({ comment: undefined });
    expect(approveInputSchema.parse({ comment: 'Fine' })).toEqual({ comment: 'Fine' });
  });

  it('lists the oldest waiting first by default', () => {
    expect(approvalInboxQuerySchema.parse({})).toMatchObject({
      sortBy: 'statusChangedAt',
      sortOrder: 'asc',
    });
  });
});
