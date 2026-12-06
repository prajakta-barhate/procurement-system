/*
 * Soft-deleted rows keep their data for history but disappear everywhere else.
 * Put `activeRecord(id)` in the `where` of every read, update and delete, so the check
 * and the write are one statement and a concurrent delete cannot slip in between.
 */

export function activeRecord(id: string) {
  return { id, deletedAt: null };
}

/** The data that soft-deletes a master-data row: hidden and inactive. */
export function softDeleteData() {
  return { deletedAt: new Date(), status: 'INACTIVE' as const };
}
