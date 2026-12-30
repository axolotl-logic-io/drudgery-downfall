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
function grimoireDateAt(instant: SQL): SQL<string> {
  return sql<string>`(
  select ${dateInTimeZone(instant, sql`owner.time_zone`)}
  from grimoires as owned
  join users as owner on owner.id = owned.user_id
  where owned.id = "tasks"."grimoire_id"
)`;
}

const GRIMOIRE_TODAY: SQL<string> = grimoireDateAt(databaseInstant());

function periodStart(date: SQL): SQL<string> {
  return sql<string>`(case ${tasks.cadence}
    when 'weekly' then date_trunc('week', ${date}::timestamp)::date
    when 'monthly' then date_trunc('month', ${date}::timestamp)::date
    else ${date}::date
  end)`;
}

function checkedOffOnDate(date: SQL<string>): SQL<boolean> {
  const checkOffPeriod = periodStart(sql`${tasks.checkedOffOn}`);
  return sql<boolean>`(${tasks.checkedOff} and (not ${tasks.recurring} or ${checkOffPeriod} = ${periodStart(date)}))`;
}

const CHECKED_OFF_NOW: SQL<boolean> = checkedOffOnDate(GRIMOIRE_TODAY);

type TaskColumns = Omit<
  ReturnType<typeof getTableColumns<typeof tasks>>,
  "checkedOff"
> & {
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
  GRIMOIRE_TODAY,
  periodStart,
  TASK_COLUMNS,
};
