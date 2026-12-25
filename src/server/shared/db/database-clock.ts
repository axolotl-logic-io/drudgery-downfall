import { type SQL, sql } from "drizzle-orm";

function databaseInstant(now?: Date): SQL {
  if (now === undefined) {
    return sql`now()`;
  }
  return sql`${now.toISOString()}::timestamptz`;
}

export { databaseInstant };
