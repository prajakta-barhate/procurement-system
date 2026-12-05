import type {
  Paginated,
  Vendor,
  VendorInput,
  VendorListQuery,
  VendorUpdate,
} from '@procurement/shared';
import type { Prisma, Vendor as VendorRow } from '../../generated/prisma/client.js';
import { ConflictError, NotFoundError } from '../../lib/errors.js';
import { withoutUndefined } from '../../lib/objects.js';
import { pageMeta, toSkipTake } from '../../lib/pagination.js';
import { fieldErrorDetails, isUniqueViolation } from '../../lib/prisma-errors.js';
import { prisma } from '../../lib/prisma.js';

function toVendor({ deletedAt, createdAt, updatedAt, ...rest }: VendorRow): Vendor {
  return { ...rest, createdAt: createdAt.toISOString(), updatedAt: updatedAt.toISOString() };
}

function listWhere({ search, status }: VendorListQuery): Prisma.VendorWhereInput {
  const contains = (value: string) => ({ contains: value, mode: 'insensitive' as const });
  return {
    deletedAt: null,
    ...(status && { status }),
    ...(search && {
      OR: [
        { name: contains(search) },
        { code: contains(search) },
        { contactPerson: contains(search) },
        { gstin: contains(search) },
      ],
    }),
  };
}

export async function listVendors(query: VendorListQuery): Promise<Paginated<Vendor>> {
  const where = listWhere(query);
  const [total, rows] = await prisma.$transaction([
    prisma.vendor.count({ where }),
    prisma.vendor.findMany({
      where,
      // id breaks ties so pages never overlap or skip rows.
      orderBy: [{ [query.sortBy]: query.sortOrder }, { id: 'asc' }],
      ...toSkipTake(query),
    }),
  ]);
  return { data: rows.map(toVendor), meta: pageMeta(query, total) };
}

async function findActiveRow(id: string): Promise<VendorRow> {
  const row = await prisma.vendor.findFirst({ where: { id, deletedAt: null } });
  if (!row) {
    throw new NotFoundError(`No vendor with id ${id}`);
  }
  return row;
}

export async function getVendor(id: string): Promise<Vendor> {
  return toVendor(await findActiveRow(id));
}

function duplicateCode(code: string): ConflictError {
  const message = `Vendor code ${code} is already in use`;
  return new ConflictError(message, fieldErrorDetails('code', message));
}

async function rethrowDuplicateCode(write: Promise<VendorRow>, code: string | undefined) {
  try {
    return await write;
  } catch (error) {
    if (code !== undefined && isUniqueViolation(error)) throw duplicateCode(code);
    throw error;
  }
}

export async function createVendor(input: VendorInput): Promise<Vendor> {
  const row = await rethrowDuplicateCode(prisma.vendor.create({ data: input }), input.code);
  return toVendor(row);
}

export async function updateVendor(id: string, changes: VendorUpdate): Promise<Vendor> {
  await findActiveRow(id);
  const row = await rethrowDuplicateCode(
    prisma.vendor.update({ where: { id }, data: withoutUndefined(changes) }),
    changes.code,
  );
  return toVendor(row);
}

/** Soft delete: the vendor disappears from lists and lookups but stays for history. */
export async function deleteVendor(id: string): Promise<void> {
  await findActiveRow(id);
  await prisma.vendor.update({
    where: { id },
    data: { deletedAt: new Date(), status: 'INACTIVE' },
  });
}
