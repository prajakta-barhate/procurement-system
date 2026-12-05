import type { Role } from '@procurement/shared';

// Fixed ids keep the seed idempotent and keep a browser's selected demo user valid across reseeds.
export const DEPARTMENTS = [
  { id: '0a5e4f0e-0001-4000-8000-000000000001', code: 'IT', name: 'Information Technology' },
  { id: '0a5e4f0e-0001-4000-8000-000000000002', code: 'ADM', name: 'Administration' },
  { id: '0a5e4f0e-0001-4000-8000-000000000003', code: 'OPS', name: 'Operations' },
  { id: '0a5e4f0e-0001-4000-8000-000000000004', code: 'FIN', name: 'Finance' },
  { id: '0a5e4f0e-0001-4000-8000-000000000005', code: 'HR', name: 'Human Resources' },
] as const;

type DepartmentCode = (typeof DEPARTMENTS)[number]['code'];

interface SeedUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  departmentCode: DepartmentCode;
}

export const USERS: readonly SeedUser[] = [
  {
    id: '0a5e4f0e-0002-4000-8000-000000000001',
    name: 'Priya Sharma',
    email: 'priya.sharma@example.com',
    role: 'REQUESTER',
    departmentCode: 'IT',
  },
  {
    id: '0a5e4f0e-0002-4000-8000-000000000002',
    name: 'Arjun Mehta',
    email: 'arjun.mehta@example.com',
    role: 'REQUESTER',
    departmentCode: 'OPS',
  },
  {
    id: '0a5e4f0e-0002-4000-8000-000000000003',
    name: 'Kavita Rao',
    email: 'kavita.rao@example.com',
    role: 'APPROVER_MANAGER',
    departmentCode: 'IT',
  },
  {
    id: '0a5e4f0e-0002-4000-8000-000000000004',
    name: 'Rohan Iyer',
    email: 'rohan.iyer@example.com',
    role: 'APPROVER_MANAGER',
    departmentCode: 'OPS',
  },
  {
    id: '0a5e4f0e-0002-4000-8000-000000000005',
    name: 'Neha Gupta',
    email: 'neha.gupta@example.com',
    role: 'APPROVER_FINANCE',
    departmentCode: 'FIN',
  },
  {
    id: '0a5e4f0e-0002-4000-8000-000000000006',
    name: 'Vikram Singh',
    email: 'vikram.singh@example.com',
    role: 'PURCHASE_OFFICER',
    departmentCode: 'ADM',
  },
  {
    id: '0a5e4f0e-0002-4000-8000-000000000007',
    name: 'Anita Desai',
    email: 'anita.desai@example.com',
    role: 'ADMIN',
    departmentCode: 'ADM',
  },
];
