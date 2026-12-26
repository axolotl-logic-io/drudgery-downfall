import { type SQL, sql } from "drizzle-orm";
import {
  DAYS_KEPT,
  NO_TOTAL_NAME,
} from "#src/constants/features/analytics/analytics.ts";
import { MS_PER_DAY } from "#src/constants/shared/time.ts";
import type { TotalKind } from "#src/domain/features/analytics/usage-event.ts";
import {
  errorEvents,
  errorGroups,
} from "#src/server/shared/db/tables/tracked-errors.ts";
import {
  actionEvents,
  pageViews,
} from "#src/server/shared/db/tables/usage-events.ts";
import { users } from "#src/server/shared/db/tables/users.ts";

const ACTION: TotalKind = "action";
const PAGE: TotalKind = "page";
const ERROR: TotalKind = "error";
// Every counted period has a row of this kind, even when nobody used the site.
// So a period without one still needs counting.
const ACTIVE_ACCOUNTS: TotalKind = "active-accounts";

// Every saved row that the totals count, in one shape.
const COUNTED_ROWS: SQL = sql`(
  select at, user_id, ${ACTION}::text as kind, action as name, outcome, count
  from ${actionEvents}
  union all
  select at, user_id, ${PAGE}::text, route, ${NO_TOTAL_NAME}::text, 1
  from ${pageViews}
  union all
  select events.at, events.user_id, ${ERROR}::text, groups.name,
    ${NO_TOTAL_NAME}::text, events.count
  from ${errorEvents} as events
  join ${errorGroups} as groups on groups.id = events.group_id
)`;

// An error isn't use, so it doesn't make an account active.
const IS_USE: SQL = sql`kind <> ${ERROR}`;

// For rows with the alias "saved". Signed-out errors have no account, so they
// stay in.
const IS_FROM_REAL_ACCOUNT: SQL = sql`not exists (
  select from ${users} as testers
  where testers.id = saved.user_id and testers.is_test_account
)`;

function startOfUtcDay(now: Date): Date {
  return new Date(Math.floor(now.getTime() / MS_PER_DAY) * MS_PER_DAY);
}

// Every row of this day and of later days is still there. Cleanup deletes only
// the rows of earlier days.
function firstKeptDay(now: Date): Date {
  return new Date(startOfUtcDay(now).getTime() - DAYS_KEPT * MS_PER_DAY);
}

export {
  ACTIVE_ACCOUNTS,
  COUNTED_ROWS,
  firstKeptDay,
  IS_FROM_REAL_ACCOUNT,
  IS_USE,
  startOfUtcDay,
};
