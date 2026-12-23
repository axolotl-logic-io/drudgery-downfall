// Parts of a select that gather a page's reads into one row, each as JSON.
// jsonRows (src/server/db/shared/one-statement.ts) gives a query's rows as one
// of the values here.
import { type SQL, type SQLWrapper, sql } from "drizzle-orm";

// The columns under the names given here, for a query whose rows jsonRows
// writes, so each row's JSON has these names as its keys.
function namedColumns(
  columns: Readonly<Record<string, SQLWrapper>>,
): Record<string, SQL.Aliased> {
  return Object.fromEntries(
    Object.entries(columns).map(([name, column]) => [
      name,
      sql`${column}`.as(name),
    ]),
  );
}

// One JSON object of the values, under the names given here.
function jsonObject(
  values: Readonly<Record<string, SQLWrapper>>,
): SQL<unknown> {
  const parts = Object.entries(values).map(
    ([name, value]) => sql`${name}::text, ${value}`,
  );
  return sql<unknown>`json_build_object(${sql.join(parts, sql.raw(", "))})`;
}

export { jsonObject, namedColumns };
