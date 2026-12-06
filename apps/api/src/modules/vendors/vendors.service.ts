import type {
  Paginated,
  Vendor,
  VendorInput,
  VendorListQuery,
  VendorUpdate,
} from '@procurement/shared';
import type { Prisma, Vendor as VendorRow } from '../../generated/prisma/client.js';
import { NotFoundError } from '../../lib/errors.js';
import { withoutUndefined } from '../../lib/objects.js';
import { pageMeta, toSkipTake } from '../../lib/pagination.js';
import { fieldConflict, withWriteErrors } from '../../lib/prisma-errors.js';
import { prisma } from '../../lib/prisma.js';
import { searchFields } from '../../lib/search.js';
import { activeRecord, softDeleteData } from '../../lib/soft-delete.js';

function toVendor({ deletedAt, createdAt, updatedAt, ...rest }: VendorRow): Vendor {
  return { ...rest, createdAt: createdAt.toISOString(), updatedAt: updatedAt.toISOString() };
}

const SEARCH_FIELDS = ['name', 'code', 'contactPerson', 'gstin'] as const;

function listWhere({ search, status, paymentTerms }: VendorListQuery): Prisma.VendorWhereInput {
  return {
    deletedAt: null,
    ...(status && { status: { in: status } }),
    ...(paymentTerms && { paymentTerms: { in: paymentTerms } }),
    ...searchFields(SEARCH_FIELDS, search),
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

function writeErrors(id: string | undefined, code: string | undefined) {
  return {
    onUnique:
      code === undefined
        ? undefined
        : () => fieldConflict('code', `Vendor code ${code} is already in use`),
    onNotFound: id === undefined ? undefined : () => vendorNotFound(id),
  };
}

export async function getVendor(id: string): Promise<Vendor> {
  const row = await prisma.vendor.findFirst({ where: activeRecord(id) });
  if (!row) throw vendorNotFound(id);
  return toVendor(row);
}

export async function createVendor(input: VendorInput): Promise<Vendor> {
  const row = await withWriteErrors(
    prisma.vendor.create({ data: input }),
    writeErrors(undefined, input.code),
  );
  return toVendor(row);
}

export async function updateVendor(id: string, changes: VendorUpdate): Promise<Vendor> {
  const row = await withWriteErrors(
    prisma.vendor.update({ where: activeRecord(id), data: withoutUndefined(changes) }),
    writeErrors(id, changes.code),
  );
  return toVendor(row);
}

/** Soft delete: the vendor disappears from lists and lookups but stays for history. */
export async function deleteVendor(id: string): Promise<void> {
  await withWriteErrors(
    prisma.vendor.update({ where: activeRecord(id), data: softDeleteData() }),
    writeErrors(id, undefined),
  );
}
