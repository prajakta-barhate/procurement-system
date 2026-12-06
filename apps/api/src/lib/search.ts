const CASE_INSENSITIVE = 'insensitive' as const;

type ContainsFilter = { contains: string; mode: typeof CASE_INSENSITIVE };

/** A Prisma `where` part matching rows where any of the fields contains the search text. */
export function searchFields<F extends string>(fields: readonly F[], search: string | undefined) {
  if (!search) return {};
  const filter: ContainsFilter = { contains: search, mode: CASE_INSENSITIVE };
  return { OR: fields.map((field) => ({ [field]: filter }) as { [K in F]?: ContainsFilter }) };
}
