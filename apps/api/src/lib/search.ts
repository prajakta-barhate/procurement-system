const CASE_INSENSITIVE = 'insensitive' as const;

export interface ContainsFilter {
  contains: string;
  mode: typeof CASE_INSENSITIVE;
}

export function containsText(search: string): ContainsFilter {
  return { contains: search, mode: CASE_INSENSITIVE };
}

/** One "column contains the text" condition per field, to combine in an OR. */
export function searchConditions<F extends string>(fields: readonly F[], search: string) {
  const filter = containsText(search);
  return fields.map((field) => ({ [field]: filter }) as { [K in F]?: ContainsFilter });
}

/** A Prisma `where` part matching rows where any of the fields contains the search text. */
export function searchFields<F extends string>(fields: readonly F[], search: string | undefined) {
  return search ? { OR: searchConditions(fields, search) } : {};
}
