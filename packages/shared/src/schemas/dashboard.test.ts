import { describe, expect, it } from 'vitest';
import { dashboardQuerySchema } from './dashboard.js';

describe('dashboardQuerySchema', () => {
  it('treats empty filters as none', () => {
    expect(dashboardQuerySchema.parse({ from: '', to: '', departmentId: '' })).toEqual({});
  });

  it('accepts a range and a department', () => {
    const query = {
      from: '2026-11-01',
      to: '2026-11-30',
      departmentId: '0a5e4f0e-0001-4000-8000-000000000001',
    };
    expect(dashboardQuerySchema.parse(query)).toEqual(query);
  });

  it('accepts a one-day range', () => {
    expect(dashboardQuerySchema.safeParse({ from: '2026-11-01', to: '2026-11-01' }).success).toBe(
      true,
    );
  });

  it('refuses an end before the start, on the end date', () => {
    const result = dashboardQuerySchema.safeParse({ from: '2026-11-30', to: '2026-11-01' });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]).toMatchObject({
      path: ['to'],
      message: 'Must be on or after the start date',
    });
  });

  it('refuses a department that is not an id', () => {
    expect(dashboardQuerySchema.safeParse({ departmentId: 'IT' }).success).toBe(false);
  });
});
