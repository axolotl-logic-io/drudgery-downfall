// The database's clock, which writes most of the times the app saves, such as
// when a task's check-off was gained. Cached reads that depend on the date use
// this same clock and pass its instant to the code that takes one.
//
// Some saved times come from the app server's clock instead
// (src/util/shared/clock.ts), because the moment that matters is not the
// save's own: an essay change is dated when the server received it, before the
// save waited for a lock; a timer starts at the moment its action read; and a
// Zotero sync is dated when it finished. The two clocks can differ slightly,
// so a new write uses the database's unless it has a reason like these.
import { type SQL, sql } from "drizzle-orm";
import { z } from "zod";
import { type Database, getDb } from "@/server/shared/db/client.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";

// The database's answer to what time it is.
const DATABASE_TIME = z.object({
  rows: z.tuple([z.object({ now: z.coerce.date() })]),
});

// An explicit instant for a query, or the transaction's clock by default.
function databaseInstant(now?: Date): SQL {
  if (now === undefined) {
    return sql`now()`;
  }
  return sql`${now.toISOString()}::timestamptz`;
}

// What time it is by the database's clock.
async function databaseNow(
  db: Pick<Database, "execute"> = getDb(),
  instant: SQL = databaseInstant(),
): Promise<Date> {
  const result = await withAppErrors("databaseNow", () =>
    db.execute(sql`select ${instant} as "now"`),
  );
  const [{ now }] = DATABASE_TIME.parse(result).rows;
  return now;
}

export { databaseInstant, databaseNow };
