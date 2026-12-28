import { type SQL, sql } from "drizzle-orm";
import type {
  ErrorCount,
  ErrorTotals,
  FailedAction,
  HealthReport,
  SlowPage,
} from "@/domain/features/analytics/reports.ts";
import type { SpeedMetric } from "@/domain/features/analytics/usage-event.ts";
import {
  type ReportOptions,
  type ReportWindow,
  readReport,
  reportWindow,
} from "@/server/features/analytics/report-window.ts";
import {
  errorEvents,
  errorGroups,
} from "@/server/shared/db/tables/tracked-errors.ts";
import {
  actionEvents,
  pageSpeeds,
} from "@/server/shared/db/tables/usage-events.ts";
import { utcDate } from "@/shared/utc-date.ts";

// The limits of a "good" result from https://web.dev/articles/vitals. A page is
// slow when more than a quarter of its loads miss one. All but CLS, which has
// no unit, are in milliseconds.
const GOOD_SPEEDS: Readonly<Record<Lowercase<SpeedMetric>, number>> = {
  lcp: 2500,
  inp: 200,
  cls: 0.1,
  fcp: 1800,
  ttfb: 800,
};
const USUAL_LOAD = 0.75;
const ERRORS_SHOWN = 20;

// New errors come first, then the most frequent.
function errorCounts({ from, isIncluded }: ReportWindow, whose: SQL): SQL {
  return sql`
    select groups.id, groups.name, groups.operation, groups.source,
      groups.message, sum(saved.count)::integer as count,
      count(distinct saved.user_id)::integer as accounts,
      (groups.first_seen_at at time zone 'UTC')::date::text as "firstSeen",
      groups.first_seen_at >= ${from} as "isNew"
    from ${errorEvents} as saved
    join ${errorGroups} as groups on groups.id = saved.group_id
    where ${isIncluded} and ${whose}
    group by groups.id
    order by "isNew" desc, count desc, groups.id
    limit ${ERRORS_SHOWN}
  `;
}

// The lists of errors stop at a limit, so they can't be counted instead.
function errorTotals({ from, isIncluded }: ReportWindow): SQL {
  return sql`
    select count(distinct groups.id)::integer as "all",
      (count(distinct groups.id)
        filter (where groups.first_seen_at >= ${from}))::integer as "new"
    from ${errorEvents} as saved
    join ${errorGroups} as groups on groups.id = saved.group_id
    where ${isIncluded}
  `;
}

function failedActions({ isIncluded }: ReportWindow): SQL {
  return sql`
    select action, reason, sum(count)::integer as count,
      count(distinct user_id)::integer as accounts
    from ${actionEvents} as saved
    where ${isIncluded} and outcome = 'failed'
    group by action, reason
    order by count desc, action, reason
  `;
}

function slowPages({ isIncluded }: ReportWindow): SQL {
  const limits = JSON.stringify(GOOD_SPEEDS);
  return sql`
    with usual as (
      select route, metric, count(*)::integer as loads,
        percentile_cont(${USUAL_LOAD}::double precision)
          within group (order by value) as value
      from ${pageSpeeds} as saved
      where ${isIncluded}
      group by route, metric
    )
    select route, metric, usual.value, limits.value::double precision as limit,
      loads
    from usual
    join jsonb_each_text(${limits}::jsonb) as limits on limits.key = lower(metric)
    where usual.value > limits.value::double precision
    order by usual.value / limits.value::double precision desc, route, metric
  `;
}

function readHealthReport(options: ReportOptions): Promise<HealthReport> {
  const window = reportWindow(options);
  return readReport(async (tx) => {
    const signedIn = await tx.execute<ErrorCount>(
      errorCounts(window, sql`saved.user_id is not null`),
    );
    const signedOut = await tx.execute<ErrorCount>(
      errorCounts(window, sql`saved.user_id is null`),
    );
    const totals = await tx.execute<ErrorTotals>(errorTotals(window));
    const failed = await tx.execute<FailedAction>(failedActions(window));
    const slow = await tx.execute<SlowPage>(slowPages(window));
    return {
      since: utcDate(options.from),
      errorTotals: totals.rows[0] ?? { all: 0, new: 0 },
      signedInErrors: signedIn.rows,
      signedOutErrors: signedOut.rows,
      failedActions: failed.rows,
      slowPages: slow.rows,
    };
  });
}

export { readHealthReport };
