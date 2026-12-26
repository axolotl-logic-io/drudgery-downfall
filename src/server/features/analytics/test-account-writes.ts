import { and, eq, ne, type SQL, sql } from "drizzle-orm";
import { NO_TOTAL_NAME } from "#src/constants/features/analytics/analytics.ts";
import type { UserId } from "#src/domain/shared/ids.ts";
import {
  ACTIVE_ACCOUNTS,
  COUNTED_ROWS,
  firstKeptDay,
  IS_USE,
} from "#src/server/features/analytics/counted-rows.ts";
import { waitForTotalsLock } from "#src/server/features/analytics/usage-totals-lock.ts";
import {
  inTransaction,
  type Transaction,
} from "#src/server/shared/db/client.ts";
import { databaseInstant } from "#src/server/shared/db/database-clock.ts";
import { usageTotals } from "#src/server/shared/db/tables/usage-totals.ts";
import { users } from "#src/server/shared/db/tables/users.ts";

// What one account adds to the totals of each counted period that still has all
// of its rows.
function shareOf(user: UserId, now: Date): SQL {
  const kept = databaseInstant(firstKeptDay(now));
  return sql`
    with periods as (
      select period, starts_on, starts_on::timestamp at time zone 'UTC' as starts_at,
        (starts_on + ('1 ' || period)::interval) at time zone 'UTC' as ends_at
      from ${usageTotals}
      where kind = ${ACTIVE_ACCOUNTS}
        and starts_on >= (${kept} at time zone 'UTC')::date
    ),
    own as materialized (
      select * from ${COUNTED_ROWS} as saved
      where user_id = ${user} and at >= ${kept}
    ),
    share as (
      select period, starts_on, kind, name, outcome, sum(count)::integer as count
      from periods join own on at >= starts_at and at < ends_at
      group by period, starts_on, kind, name, outcome
      union all
      select distinct period, starts_on, ${ACTIVE_ACCOUNTS}::text,
        ${NO_TOTAL_NAME}::text, ${NO_TOTAL_NAME}::text, 1
      from periods join own on at >= starts_at and at < ends_at and ${IS_USE}
    )
  `;
}

async function takeShareOut(
  tx: Transaction,
  user: UserId,
  now: Date,
): Promise<void> {
  await tx.execute(sql`
    ${shareOf(user, now)}
    update ${usageTotals} as totals
    set count = greatest(totals.count - share.count, 0),
      accounts = greatest(totals.accounts - 1, 0)
    from share
    where totals.period = share.period and totals.starts_on = share.starts_on
      and totals.kind = share.kind and totals.name = share.name
      and totals.outcome = share.outcome
  `);
  // The row for active accounts stays at 0, because it marks its period as
  // counted.
  await tx.execute(sql`
    delete from ${usageTotals} where count = 0 and kind <> ${ACTIVE_ACCOUNTS}
  `);
}

async function putShareBack(
  tx: Transaction,
  user: UserId,
  now: Date,
): Promise<void> {
  await tx.execute(sql`
    ${shareOf(user, now)}
    insert into ${usageTotals} as totals
      (period, starts_on, kind, name, outcome, count, accounts)
    select period, starts_on, kind, name, outcome, count, 1 from share
    on conflict (period, starts_on, kind, name, outcome) do update set
      count = totals.count + excluded.count,
      accounts = totals.accounts + excluded.accounts
  `);
}

// Marking an account takes its own rows out of the totals, and unmarking puts
// them back. The totals aren't counted again, because rows that were deleted
// when someone asked would then disappear from them.
function setTestAccount(
  user: UserId,
  isTestAccount: boolean,
  now: Date,
): Promise<"changed" | "unchanged"> {
  return inTransaction(async (tx) => {
    await waitForTotalsLock(tx);
    const changed = await tx
      .update(users)
      .set({ isTestAccount })
      .where(and(eq(users.id, user), ne(users.isTestAccount, isTestAccount)))
      .returning({ id: users.id });
    if (changed.length === 0) {
      return "unchanged";
    }
    await (isTestAccount ? takeShareOut : putShareBack)(tx, user, now);
    return "changed";
  });
}

export { setTestAccount };
