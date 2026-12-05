import type { Paginated, Vendor } from '@procurement/shared';

export function testVendor(overrides: Partial<Vendor> = {}): Vendor {
  return {
    id: '0a5e4f0e-0003-4000-8000-000000000001',
    code: 'VEN-001',
    name: 'Sahyadri Office Supplies Pvt Ltd',
    contactPerson: 'Meera Kulkarni',
    email: 'meera.kulkarni@example.com',
    phone: '+91 98765 43001',
    gstin: '27AAPFU0939F1ZV',
    address: 'Plot 12, MIDC Bhosari, Pune 411026',
    paymentTerms: 'NET_30',
    status: 'ACTIVE',
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-02T10:00:00.000Z',
    ...overrides,
  };
}

export function vendorPage(data: Vendor[]): Paginated<Vendor> {
  return { data, meta: { page: 1, pageSize: 20, total: data.length, totalPages: 1 } };
}
