import { type SQL, sql } from "drizzle-orm";
import type { Transaction } from "#src/server/shared/db/client.ts";

// The lock ends with its transaction, because the connection pooler can give
// the connection to someone else afterwards.
const LOCK_KEY: SQL = sql`hashtext('usage-totals')`;

async function didTakeTotalsLock(tx: Transaction): Promise<boolean> {
  const { rows } = await tx.execute<{ readonly held: boolean }>(
    sql`select pg_try_advisory_xact_lock(${LOCK_KEY}) as held`,
  );
  return rows[0]?.held === true;
}

async function waitForTotalsLock(tx: Transaction): Promise<void> {
  await tx.execute(sql`select pg_advisory_xact_lock(${LOCK_KEY})`);
}

export { didTakeTotalsLock, waitForTotalsLock };
