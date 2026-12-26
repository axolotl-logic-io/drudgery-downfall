import { sql } from "drizzle-orm";
import {
  NO_TOTAL_NAME,
  TOTAL_PERIODS,
} from "#src/constants/features/analytics/analytics.ts";
import {
  ACTIVE_ACCOUNTS,
  COUNTED_ROWS,
  IS_FROM_REAL_ACCOUNT,
  IS_USE,
  startOfUtcDay,
} from "#src/server/features/analytics/counted-rows.ts";
import type { Transaction } from "#src/server/shared/db/client.ts";
import { databaseInstant } from "#src/server/shared/db/database-clock.ts";
import { errorEvents } from "#src/server/shared/db/tables/tracked-errors.ts";
import {
  actionEvents,
  pageViews,
} from "#src/server/shared/db/tables/usage-events.ts";
import { usageTotals } from "#src/server/shared/db/tables/usage-totals.ts";

// Counts every finished UTC day, week and month that has no totals yet, from
// the first saved row or the first counted day, whichever is earlier. One
// statement does it all, so either every missing period is counted or none is.
// Each total is set from the rows, never added to.
async function countMissingTotals(tx: Transaction, now: Date): Promise<void> {
  const today = sql`(${databaseInstant(startOfUtcDay(now))} at time zone 'UTC')`;
  await tx.execute(sql`
    with first_day as (
      select least(
        (select min(at) from ${actionEvents}) at time zone 'UTC',
        (select min(at) from ${pageViews}) at time zone 'UTC',
        (select min(at) from ${errorEvents}) at time zone 'UTC',
        (select min(starts_on) from ${usageTotals}
          where period = 'day' and kind = ${ACTIVE_ACCOUNTS})::timestamp
      ) as at
    ),
    missing as materialized (
      select periods.period, starts_at::date as starts_on,
        starts_at at time zone 'UTC' as starts_at,
        (starts_at + length) at time zone 'UTC' as ends_at
      from first_day
      cross join unnest(${sql.param(TOTAL_PERIODS)}::text[])
        as periods (period)
      cross join lateral (
        select ('1 ' || periods.period)::interval as length
      ) as lengths
      cross join lateral generate_series(
        date_trunc(periods.period, first_day.at), ${today} - length, length
      ) as starts_at
      where not exists (
        select from ${usageTotals} as totals
        where totals.period = periods.period
          and totals.starts_on = starts_at::date
          and totals.kind = ${ACTIVE_ACCOUNTS}
      )
    ),
    counted as materialized (
      select * from ${COUNTED_ROWS} as saved
      where at >= (select min(starts_at) from missing)
        and at < (select max(ends_at) from missing)
        and ${IS_FROM_REAL_ACCOUNT}
    )
    insert into ${usageTotals}
      (period, starts_on, kind, name, outcome, count, accounts)
    select period, starts_on, kind, name, outcome, sum(count)::integer,
      count(distinct user_id)::integer
    from missing join counted on at >= starts_at and at < ends_at
    group by period, starts_on, kind, name, outcome
    union all
    select period, starts_on, ${ACTIVE_ACCOUNTS}, ${NO_TOTAL_NAME},
      ${NO_TOTAL_NAME}, count(distinct user_id)::integer,
      count(distinct user_id)::integer
    from missing
    left join counted on at >= starts_at and at < ends_at and ${IS_USE}
    group by period, starts_on
    on conflict (period, starts_on, kind, name, outcome)
      do update set count = excluded.count, accounts = excluded.accounts
  `);
}

export { countMissingTotals };
