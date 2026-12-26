import { sql } from "drizzle-orm";
import type { UserId } from "#src/domain/shared/ids.ts";
import { getDb, inTransaction } from "#src/server/shared/db/client.ts";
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

interface TrackedRowCounts extends Record<string, unknown> {
  readonly actions: number;
  readonly pageViews: number;
  readonly pageSpeeds: number;
  readonly errors: number;
}

async function countTrackedRows(
  user: UserId,
  before?: Date,
): Promise<TrackedRowCounts> {
  const isEarlier =
    before === undefined ? sql`` : sql`and at < ${databaseInstant(before)}`;
  const own = sql`user_id = ${user} ${isEarlier}`;
  const { rows } = await getDb().execute<TrackedRowCounts>(sql`
    select
      (select count(*) from ${actionEvents} where ${own})::integer as "actions",
      (select count(*) from ${pageViews} where ${own})::integer as "pageViews",
      (select count(*) from ${pageSpeeds} where ${own})::integer as "pageSpeeds",
      (select count(*) from ${errorEvents} where ${own})::integer as "errors"
  `);
  const [counts] = rows;
  if (counts === undefined) {
    throw new Error("The database counted nothing");
  }
  return counts;
}

// Locking the groups first makes a new error wait, so none can be lost with a
// group that looked empty. Error saves lock groups in order of fingerprint, so
// the same order here prevents a deadlock. The answer is the database's time of the deletion:
// any earlier row should be gone, and a later one is new.
function deleteTrackedRows(user: UserId): Promise<Date> {
  return inTransaction(async (tx) => {
    const { rows } = await tx.execute<{ readonly id: string }>(sql`
      select id from ${errorGroups}
      where id in (
        select group_id from ${errorEvents} where user_id = ${user}
      )
      order by fingerprint collate "C"
      for update
    `);
    await tx.execute(sql`delete from ${actionEvents} where user_id = ${user}`);
    await tx.execute(sql`delete from ${pageViews} where user_id = ${user}`);
    await tx.execute(sql`delete from ${pageSpeeds} where user_id = ${user}`);
    await tx.execute(sql`delete from ${errorEvents} where user_id = ${user}`);
    await tx.execute(sql`
      delete from ${errorGroups}
      where id = any(${sql.param(rows.map(({ id }) => id))}::uuid[])
        and not exists (
          select from ${errorEvents} where group_id = ${errorGroups.id}
        )
    `);
    const { rows: times } = await tx.execute<{ readonly now: string }>(
      sql`select to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as now`,
    );
    return new Date(times[0]?.now ?? Number.NaN);
  });
}

export type { TrackedRowCounts };
export { countTrackedRows, deleteTrackedRows };
