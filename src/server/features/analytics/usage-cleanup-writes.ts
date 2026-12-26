import { type SQL, sql } from "drizzle-orm";
import {
  firstKeptDay,
  startOfUtcDay,
} from "#src/server/features/analytics/counted-rows.ts";
import type { Transaction } from "#src/server/shared/db/client.ts";
import { databaseInstant } from "#src/server/shared/db/database-clock.ts";
import {
  errorEvents,
  errorGroups,
} from "#src/server/shared/db/tables/tracked-errors.ts";
import {
  actionEvents,
  pageSpeeds,
  pageViews,
} from "#src/server/shared/db/tables/usage-events.ts";

const ROWS_PER_BATCH = 5000;

type EventTable =
  | typeof actionEvents
  | typeof errorEvents
  | typeof pageSpeeds
  | typeof pageViews;

function deletedRows(table: EventTable, before: SQL): SQL {
  return sql`
    delete from ${table} where id = any(array(
      select id from ${table} where at < ${before}
      order by at limit ${ROWS_PER_BATCH}
    )) returning 1
  `;
}

// Call this only after every finished period has its totals. A row this old is
// always in a finished day, week and month.
async function deleteOldRows(
  tx: Transaction,
  now: Date,
): Promise<"finished" | "more-left"> {
  const before = databaseInstant(firstKeptDay(now));
  const { rows } = await tx.execute<{ readonly most: number }>(sql`
    with actions as (${deletedRows(actionEvents, before)}),
    views as (${deletedRows(pageViews, before)}),
    speeds as (${deletedRows(pageSpeeds, before)}),
    errors as (${deletedRows(errorEvents, before)})
    select greatest(
      (select count(*) from actions), (select count(*) from views),
      (select count(*) from speeds), (select count(*) from errors)
    )::integer as most
  `);
  const groups = await deleteEmptyGroups(tx, now);
  const most = Math.max(rows[0]?.most ?? 0, groups);
  return most < ROWS_PER_BATCH ? "finished" : "more-left";
}

// Saving an error raises last_seen_at. The outer check on it keeps a group that
// gets a new event while this waits for the group's row.
async function deleteEmptyGroups(tx: Transaction, now: Date): Promise<number> {
  const today = databaseInstant(startOfUtcDay(now));
  const { rows } = await tx.execute(sql`
    delete from ${errorGroups}
    where last_seen_at < ${today} and id = any(array(
      select groups.id from ${errorGroups} as groups
      where groups.last_seen_at < ${today} and not exists (
        select from ${errorEvents} as events where events.group_id = groups.id
      )
      limit ${ROWS_PER_BATCH}
    )) returning 1
  `);
  return rows.length;
}

export { deleteOldRows };
