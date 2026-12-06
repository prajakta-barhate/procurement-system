import type { Item, ItemInput, ItemListQuery, ItemUpdate, Paginated } from '@procurement/shared';
import type { Prisma, Item as ItemRow } from '../../generated/prisma/client.js';
import { NotFoundError } from '../../lib/errors.js';
import { moneyString } from '../../lib/money.js';
import { withoutUndefined } from '../../lib/objects.js';
import { pageMeta, toSkipTake } from '../../lib/pagination.js';
import { fieldConflict, withWriteErrors } from '../../lib/prisma-errors.js';
import { prisma } from '../../lib/prisma.js';
import { searchFields } from '../../lib/search.js';
import { activeRecord, softDeleteData } from '../../lib/soft-delete.js';

function toItem({ deletedAt, estimatedUnitPrice, createdAt, updatedAt, ...rest }: ItemRow): Item {
  return {
    ...rest,
    estimatedUnitPrice: moneyString(estimatedUnitPrice),
    createdAt: createdAt.toISOString(),
    updatedAt: updatedAt.toISOString(),
  };
}

const SEARCH_FIELDS = ['name', 'code', 'description'] as const;

function listWhere({ search, status, category }: ItemListQuery): Prisma.ItemWhereInput {
  return {
    deletedAt: null,
    ...(status && { status: { in: status } }),
    ...(category && { category: { in: category } }),
    ...searchFields(SEARCH_FIELDS, search),
  };
}

export async function listItems(query: ItemListQuery): Promise<Paginated<Item>> {
  const where = listWhere(query);
  const [total, rows] = await prisma.$transaction([
    prisma.item.count({ where }),
    prisma.item.findMany({
      where,
      // id breaks ties so pages never overlap or skip rows.
      orderBy: [{ [query.sortBy]: query.sortOrder }, { id: 'asc' }],
      ...toSkipTake(query),
    }),
  ]);
  return { data: rows.map(toItem), meta: pageMeta(query, total) };
}

function itemNotFound(id: string): NotFoundError {
  return new NotFoundError(`No item with id ${id}`);
}

function writeErrors(id: string | undefined, code: string | undefined) {
  return {
    onUnique:
      code === undefined
        ? undefined
        : () => fieldConflict('code', `Item code ${code} is already in use`),
    onNotFound: id === undefined ? undefined : () => itemNotFound(id),
  };
}

export async function getItem(id: string): Promise<Item> {
  const row = await prisma.item.findFirst({ where: activeRecord(id) });
  if (!row) throw itemNotFound(id);
  return toItem(row);
}

export async function createItem(input: ItemInput): Promise<Item> {
  const row = await withWriteErrors(
    prisma.item.create({ data: input }),
    writeErrors(undefined, input.code),
  );
  return toItem(row);
}

export async function updateItem(id: string, changes: ItemUpdate): Promise<Item> {
  const row = await withWriteErrors(
    prisma.item.update({ where: activeRecord(id), data: withoutUndefined(changes) }),
    writeErrors(id, changes.code),
  );
  return toItem(row);
}

/** Soft delete: the item disappears from lists and pickers but stays for past documents. */
export async function deleteItem(id: string): Promise<void> {
  await withWriteErrors(
    prisma.item.update({ where: activeRecord(id), data: softDeleteData() }),
    writeErrors(id, undefined),
  );
}
