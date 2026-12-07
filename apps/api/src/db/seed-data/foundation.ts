import type { Role } from '@procurement/shared';

// A cosmetics manufacturer's departments. Fixed ids keep the seed idempotent and keep a browser's selected demo user valid across reseeds.
export const DEPARTMENTS = [
  { id: '0a5e4f0e-0001-4000-8000-000000000001', code: 'RND', name: 'Research and Development' },
  { id: '0a5e4f0e-0001-4000-8000-000000000002', code: 'QC', name: 'Quality Control' },
  { id: '0a5e4f0e-0001-4000-8000-000000000003', code: 'PRD', name: 'Production' },
  { id: '0a5e4f0e-0001-4000-8000-000000000004', code: 'FIN', name: 'Finance' },
  { id: '0a5e4f0e-0001-4000-8000-000000000005', code: 'MKT', name: 'Marketing' },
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
    departmentCode: 'RND',
  },
  {
    id: '0a5e4f0e-0002-4000-8000-000000000002',
    name: 'Arjun Mehta',
    email: 'arjun.mehta@example.com',
    role: 'REQUESTER',
    departmentCode: 'PRD',
  },
  {
    id: '0a5e4f0e-0002-4000-8000-000000000003',
    name: 'Kavita Rao',
    email: 'kavita.rao@example.com',
    role: 'APPROVER_MANAGER',
    departmentCode: 'RND',
  },
  {
    id: '0a5e4f0e-0002-4000-8000-000000000004',
    name: 'Rohan Iyer',
    email: 'rohan.iyer@example.com',
    role: 'APPROVER_MANAGER',
    departmentCode: 'PRD',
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
    departmentCode: 'FIN',
  },
  {
    id: '0a5e4f0e-0002-4000-8000-000000000007',
    name: 'Anita Desai',
    email: 'anita.desai@example.com',
    role: 'ADMIN',
    departmentCode: 'FIN',
  },
  {
    id: '0a5e4f0e-0002-4000-8000-000000000008',
    name: 'Sameer Kulkarni',
    email: 'sameer.kulkarni@example.com',
    role: 'APPROVER_MANAGER',
    departmentCode: 'RND',
  },
  {
    id: '0a5e4f0e-0002-4000-8000-000000000009',
    name: 'Meera Nair',
    email: 'meera.nair@example.com',
    role: 'APPROVER_MANAGER',
    departmentCode: 'PRD',
  },
  {
    id: '0a5e4f0e-0002-4000-8000-000000000010',
    name: 'Farhan Qureshi',
    email: 'farhan.qureshi@example.com',
    role: 'APPROVER_FINANCE',
    departmentCode: 'FIN',
  },
  {
    id: '0a5e4f0e-0002-4000-8000-000000000011',
    name: 'Deepak Joshi',
    email: 'deepak.joshi@example.com',
    role: 'APPROVER_MANAGER',
    departmentCode: 'QC',
  },
  {
    id: '0a5e4f0e-0002-4000-8000-000000000012',
    name: 'Sneha Patil',
    email: 'sneha.patil@example.com',
    role: 'REQUESTER',
    departmentCode: 'QC',
  },
  {
    id: '0a5e4f0e-0002-4000-8000-000000000013',
    name: 'Ritu Bansal',
    email: 'ritu.bansal@example.com',
    role: 'APPROVER_MANAGER',
    departmentCode: 'MKT',
  },
  {
    id: '0a5e4f0e-0002-4000-8000-000000000014',
    name: 'Karan Malhotra',
    email: 'karan.malhotra@example.com',
    role: 'REQUESTER',
    departmentCode: 'MKT',
  },
];
