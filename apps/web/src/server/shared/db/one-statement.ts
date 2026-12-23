// Several queries sent as one statement, so a page or an action asks the
// database for everything it needs in one round trip.
import { type SQL, type SQLWrapper, sql } from "drizzle-orm";
import { z } from "zod";
import type { Transaction } from "@/server/shared/db/client.ts";

// Runs the queries as one statement. None sees what another writes, and no
// two may write the same row. Postgres checks their references at its end,
// so one can add a row that another's row names. They run in no fixed
// order: when one must follow another, write them as parts that read each
// other's returned rows.
async function saveTogether(
  tx: Transaction,
  queries: readonly SQLWrapper[],
): Promise<void> {
  if (queries.length === 0) {
    return;
  }
  const parts = queries.map((query, index) => {
    const name = sql.identifier(`write_${index}`);
    return sql`${name} as ${query}`;
  });
  const list = sql.join(parts, sql.raw(", "));
  await tx.execute(sql`with ${list} select 1`);
}

// A query's rows as one JSON array, in the query's order, for a column of a
// larger select. Each of the query's columns needs a name of its own: one
// row's keys are those names. Select a numeric or bigint column as text,
// because JSON.parse can't keep all its digits.
function jsonRows(query: SQLWrapper): SQL<unknown> {
  return sql<unknown>`(select coalesce(json_agg(part), '[]') from ${query} part)`;
}

// A timestamptz as Postgres writes it in JSON.
const JSON_INSTANT: z.ZodType<Date> = z.iso
  .datetime({ offset: true })
  .transform((value) => new Date(value));

export { JSON_INSTANT, jsonRows, saveTogether };
