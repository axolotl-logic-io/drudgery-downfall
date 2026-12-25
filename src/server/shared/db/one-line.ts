import { type SQL, sql } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";

// A check constraint can't take parameters.
function isOneLine(column: PgColumn, max: number): SQL {
  return sql`${column} = btrim(${column}) and char_length(${column}) between 1 and ${max} and ${column} !~ U&'[\\000A\\000D\\2028\\2029]'`.inlineParams();
}

export { isOneLine };
