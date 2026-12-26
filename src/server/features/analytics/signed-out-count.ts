import { sql } from "drizzle-orm";
import { TOTAL_PERIODS } from "@/constants/features/analytics/analytics.ts";
import type {
  ActionName,
  ActionOutcome,
  TotalKind,
} from "@/domain/features/analytics/usage-event.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { databaseInstant } from "@/server/shared/db/database-clock.ts";
import { usageTotals } from "@/server/shared/db/tables/usage-totals.ts";

const SIGNED_OUT: TotalKind = "signed-out";

// Nobody is signed in, so there is no row to save, and no account to count.
async function countSignedOut(
  tx: Transaction,
  action: ActionName,
  outcome: ActionOutcome,
  at: Date,
): Promise<void> {
  await tx.execute(sql`
    insert into ${usageTotals}
      (period, starts_on, kind, name, outcome, count, accounts)
    select period,
      date_trunc(period, ${databaseInstant(at)} at time zone 'UTC')::date,
      ${SIGNED_OUT}, ${action}, ${outcome}, 1, 0
    from unnest(${sql.param(TOTAL_PERIODS)}::text[]) as period
    on conflict (period, starts_on, kind, name, outcome)
      do update set count = ${usageTotals.count} + 1
  `);
}

export { countSignedOut };
