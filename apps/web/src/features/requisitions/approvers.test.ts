import { describe, expect, it } from 'vitest';
import { approvalStepLabel, approverNames } from './approvers';

const user = (name: string) => ({ id: '0a5e4f0e-0002-4000-8000-000000000003', name });

describe('approverNames', () => {
  it.each([
    [[], 'an admin'],
    [['Neha Gupta'], 'Neha Gupta'],
    [['Kavita Rao', 'Sameer Kulkarni'], 'Kavita Rao or Sameer Kulkarni'],
    [['A', 'B', 'C'], 'A, B or C'],
  ])('%j → %s', (names, text) => {
    expect(approverNames({ step: 'MANAGER', users: names.map(user) })).toBe(text);
  });

  it('labels the step', () => {
    expect(approvalStepLabel({ step: 'FINANCE', users: [] })).toBe('finance approval');
  });
});
