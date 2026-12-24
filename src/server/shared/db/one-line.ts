import { type SQL, sql } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";

// For a table's check: the column holds one line of 1 to max characters, with
// no spaces around it. It is a little looser than the code's rule
// (src/domain/shared/one-line-text.ts): char_length counts code points where
// the code counts UTF-16 units, and btrim removes only spaces. The limit is
// written into the SQL, since a check can't take parameters.
function isOneLine(column: PgColumn, max: number): SQL {
  return sql`${column} = btrim(${column}) and char_length(${column}) between 1 and ${max} and ${column} !~ U&'[\\000A\\000D\\2028\\2029]'`.inlineParams();
}

export { isOneLine };
