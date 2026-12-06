import type { Item } from '@procurement/shared';

export function testItem(overrides: Partial<Item> = {}): Item {
  return {
    id: '0a5e4f0e-0004-4000-8000-000000000006',
    code: 'ITM-006',
    name: 'A4 copier paper, 75 gsm',
    description: '500 sheets per ream',
    category: 'STATIONERY',
    unitOfMeasure: 'REAM',
    estimatedUnitPrice: '285.00',
    status: 'ACTIVE',
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-02T10:00:00.000Z',
    ...overrides,
  };
}
