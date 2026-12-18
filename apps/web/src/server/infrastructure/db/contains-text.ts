// A case-insensitive substring match that treats SQL pattern characters literally.
import { type SQL, sql } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";

const LIKE_SPECIAL = /[\\%_]/gu;

function containsText(column: PgColumn, text: string): SQL {
  return sql`${column} ilike ${`%${text.replaceAll(LIKE_SPECIAL, "\\$&")}%`}`;
}

export { containsText };
