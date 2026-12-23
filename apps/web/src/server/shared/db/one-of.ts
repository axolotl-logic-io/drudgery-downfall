import { type SQL, sql } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";

// For a table's check: the column holds one of these values. They are
// written into the SQL, since a check can't take parameters.
function isOneOf(column: PgColumn, values: readonly (string | number)[]): SQL {
  const list = sql.join(
    values.map((value) => sql`${value}`),
    sql`, `,
  );
  return sql`${column} in (${list.inlineParams()})`;
}

export { isOneOf };
