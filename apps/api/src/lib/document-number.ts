import { todayIsoDate } from '@procurement/shared';
import type { Prisma } from '../generated/prisma/client.js';

/**
 * Allocates the next document number, e.g. "PR-2026-0007" (ADR-006). The counter row is
 * incremented with one INSERT … ON CONFLICT DO UPDATE … RETURNING inside the caller's
 * transaction: concurrent callers wait on the row lock, and a rollback leaves no gap.
 */
export async function nextDocumentNumber(
  tx: Prisma.TransactionClient,
  prefix: string,
  now: Date = new Date(),
): Promise<string> {
  const year = Number(todayIsoDate(now).slice(0, 4));
  const [row] = await tx.$queryRaw<{ lastValue: number }[]>`
    INSERT INTO "document_sequences" ("prefix", "year", "lastValue")
    VALUES (${prefix}, ${year}, 1)
    ON CONFLICT ("prefix", "year")
    DO UPDATE SET "lastValue" = "document_sequences"."lastValue" + 1
    RETURNING "lastValue"`;
  if (!row) throw new Error(`Could not allocate a ${prefix} number`);
  return formatDocumentNumber(prefix, year, row.lastValue);
}

export function formatDocumentNumber(prefix: string, year: number, value: number): string {
  return `${prefix}-${year}-${String(value).padStart(4, '0')}`;
}
