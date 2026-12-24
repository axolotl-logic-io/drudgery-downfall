// Giving each of several rows its own number in one update, such as its
// position, pinned row or task number.
import { type AnyColumn, type SQL, sql } from "drizzle-orm";

// The number each id takes, as an SQL expression of idColumn. A row whose
// id isn't among them takes null, so the update names the same ids or knows
// that they are all of its rows. numbers can't be empty.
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
