import { type SQL, sql } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";

// A check constraint can't take parameters.
function isOneOf(column: PgColumn, values: readonly (string | number)[]): SQL {
  const list = sql.join(
    values.map((value) => sql`${value}`),
    sql`, `,
  );
  return sql`${column} in (${list.inlineParams()})`;
}

export { isOneOf };
