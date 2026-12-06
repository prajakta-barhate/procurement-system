import { describe, expect, it } from 'vitest';
import { originOf, originState, rootOrigin } from './navigation-origin';

const approvals = { to: '/approvals?search=x', label: 'Back to approvals' };
const requisition = { to: '/requisitions/1', label: 'Back to PR-1', state: { origin: approvals } };

describe('navigation origin', () => {
  it('reads the origin from history state, ignoring anything else', () => {
    expect(originOf({ origin: approvals, notice: 'Saved' })).toEqual(approvals);
    expect(originOf({ origin: { to: 'https://evil.example', label: 'x' } })).toBeUndefined();
    expect(originOf(null)).toBeUndefined();
    expect(originOf({ notice: 'Saved' })).toBeUndefined();
  });

  it('follows the chain to where the journey started', () => {
    expect(rootOrigin({ origin: requisition })).toEqual(approvals);
    expect(rootOrigin({ origin: approvals })).toEqual(approvals);
    expect(rootOrigin(undefined)).toBeUndefined();
  });

  it('keeps only the origin, dropping one-off parts', () => {
    expect(originState({ origin: approvals, notice: 'Saved' })).toEqual({ origin: approvals });
    expect(originState({ notice: 'Saved' })).toBeUndefined();
  });
});
