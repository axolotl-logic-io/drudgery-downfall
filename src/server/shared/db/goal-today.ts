import { getTableColumns, type SQL, sql } from "drizzle-orm";
import { databaseInstant } from "@/server/shared/db/database-clock.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";

function dateInTimeZone(instant: SQL, timeZone: SQL): SQL<string> {
  return sql<string>`(${instant} at time zone ${timeZone})::date`;
}

function checkOffDay(timeZone: SQL): SQL<string> {
  const gainedOn = dateInTimeZone(sql`${events.gainedAt}`, timeZone);
  return sql<string>`coalesce(${events.checkOffDay}, ${gainedOn})`;
}

// The outer column is written in full so that the subquery stays correlated.
function goalDateAt(instant: SQL): SQL<string> {
  return sql<string>`(
  select ${dateInTimeZone(instant, sql`owner.time_zone`)}
  from goals as owned
  join users as owner on owner.id = owned.user_id
  where owned.id = "tasks"."goal_id"
)`;
}

const OWNER_TIME_ZONE: SQL<string> = sql`(
  select owner.time_zone
  from goals as owned
  join users as owner on owner.id = owned.user_id
  where owned.id = "tasks"."goal_id"
)`;

const GOAL_TODAY: SQL<string> = goalDateAt(databaseInstant());

function periodStart(date: SQL): SQL<string> {
  return sql<string>`(case ${tasks.cadence}
    when 'weekly' then date_trunc('week', ${date}::timestamp)::date
    when 'monthly' then date_trunc('month', ${date}::timestamp)::date
    else ${date}::date
  end)`;
}

function checkOffsOnDays(isCounted: (day: SQL<string>) => SQL): SQL<number> {
  return sql<number>`(
    select count(*)::integer from events
    where ${events.goalId} = "tasks"."goal_id"
      and ${events.event} = 'checking-off'
      and ${events.source} = "tasks"."task_number"::text
      and ${isCounted(checkOffDay(OWNER_TIME_ZONE))}
  )`;
}

function timesOnDate(date: SQL<string>): SQL<number> {
  return checkOffsOnDays((day) => sql`${day} = ${date}`);
}

/** How often a habit was done in the period that a date is in. */
function timesInPeriod(date: SQL<string>): SQL<number> {
  return checkOffsOnDays((day) => sql`${periodStart(day)} = ${periodStart(date)}`);
}

/**
 * A one-off task stays checked off. A habit counts as checked off once it was
 * done as often as its aim in the period that the date is in.
 */
function checkedOffOnDate(date: SQL<string>): SQL<boolean> {
  return sql<boolean>`(case
    when ${tasks.recurring} then ${timesInPeriod(date)} >= ${tasks.aimTimes}
    else ${tasks.checkedOff}
  end)`;
}

const HAS_NO_CHECK_OFFS: SQL<boolean> = sql<boolean>`(${checkOffsOnDays(() => sql`true`)} = 0)`;

const CHECKED_OFF_NOW: SQL<boolean> = checkedOffOnDate(GOAL_TODAY);

type TaskColumns = Omit<ReturnType<typeof getTableColumns<typeof tasks>>, "checkedOff"> & {
  readonly checkedOff: SQL<boolean>;
};

const TASK_COLUMNS: TaskColumns = {
  ...getTableColumns(tasks),
  checkedOff: CHECKED_OFF_NOW.mapWith(Boolean),
};

export {
  CHECKED_OFF_NOW,
  checkedOffOnDate,
  checkOffDay,
  dateInTimeZone,
  GOAL_TODAY,
  HAS_NO_CHECK_OFFS,
  periodStart,
  TASK_COLUMNS,
  timesInPeriod,
  timesOnDate,
};
