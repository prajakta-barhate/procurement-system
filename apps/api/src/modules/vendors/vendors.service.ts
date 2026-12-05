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
import { fieldErrorDetails, isRecordNotFound, isUniqueViolation } from '../../lib/prisma-errors.js';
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

function vendorNotFound(id: string): NotFoundError {
  return new NotFoundError(`No vendor with id ${id}`);
}

/** Only vendors that are not soft-deleted can be read or changed. */
function activeVendor(id: string) {
  return { id, deletedAt: null };
}

async function findActiveRow(id: string): Promise<VendorRow> {
  const row = await prisma.vendor.findFirst({ where: activeVendor(id) });
  if (!row) throw vendorNotFound(id);
  return row;
}

export async function getVendor(id: string): Promise<Vendor> {
  return toVendor(await findActiveRow(id));
}

function duplicateCode(code: string): ConflictError {
  const message = `Vendor code ${code} is already in use`;
  return new ConflictError(message, fieldErrorDetails('code', message));
}

/** Turns Prisma's unique and missing-row errors into the API's 409 and 404. */
async function withVendorErrors(
  write: Promise<VendorRow>,
  { id, code }: { id?: string; code?: string | undefined },
): Promise<VendorRow> {
  try {
    return await write;
  } catch (error) {
    if (code !== undefined && isUniqueViolation(error)) throw duplicateCode(code);
    if (id !== undefined && isRecordNotFound(error)) throw vendorNotFound(id);
    throw error;
  }
}

export async function createVendor(input: VendorInput): Promise<Vendor> {
  const row = await withVendorErrors(prisma.vendor.create({ data: input }), { code: input.code });
  return toVendor(row);
}

// Each write filters out deleted vendors in the same statement, so a vendor deleted
// concurrently cannot be changed between a check and the write.
export async function updateVendor(id: string, changes: VendorUpdate): Promise<Vendor> {
  const row = await withVendorErrors(
    prisma.vendor.update({ where: activeVendor(id), data: withoutUndefined(changes) }),
    { id, code: changes.code },
  );
  return toVendor(row);
}

/** Soft delete: the vendor disappears from lists and lookups but stays for history. */
export async function deleteVendor(id: string): Promise<void> {
  await withVendorErrors(
    prisma.vendor.update({
      where: activeVendor(id),
      data: { deletedAt: new Date(), status: 'INACTIVE' },
    }),
    { id },
  );
}
