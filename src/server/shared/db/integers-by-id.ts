import { type AnyColumn, type SQL, sql } from "drizzle-orm";

function integersById(
  idColumn: AnyColumn,
  numbers: Iterable<readonly [id: string, number: number | null]>,
): SQL {
  const cases = sql.join(
    Array.from(
      numbers,
      ([id, number]) => sql`when ${id}::uuid then ${number}::integer`,
    ),
    sql` `,
  );
  return sql`case ${idColumn} ${cases} end`;
}

export { integersById };
