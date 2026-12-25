// A grimoire's day starts at midnight in its owner's time zone (users.
// time_zone), for every member alike, and so do its weeks, from Monday, and
// its months. Nothing runs at midnight: a recurring task stays checked off
// only in the day, week or month, by its cadence, that holds the date it
// was checked off (tasks.checked_off_on), so each read after that
// period finds it unchecked. Its check-off events stay, and give its
// streak.
//
// Reading the owner's time zone is a read across users that owner-scope
// allows: it names no one and reaches nothing else of the owner's.

import { getTableColumns, type SQL, sql } from "drizzle-orm";
import { databaseInstant } from "@/server/shared/db/database-clock.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";

// The date of a timestamptz in the grimoire owner's time zone.
function dateInTimeZone(instant: SQL, timeZone: SQL): SQL<string> {
  return sql<string>`(${instant} at time zone ${timeZone})::date`;
}

// The date that an events row's check-off counts for: the one saved with it, or
// else the date it was made in the grimoire owner's time zone.
function checkOffDay(timeZone: SQL): SQL<string> {
  const gainedOn = dateInTimeZone(sql`${events.gainedAt}`, timeZone);
  return sql<string>`coalesce(${events.checkOffDay}, ${gainedOn})`;
}

// The date at an instant, a Postgres timestamptz, as a Postgres date in the
// time zone of the owner of the grimoire of the tasks row the query reads
// or writes. The outer column is written in full so it stays a correlated
// subquery.
function grimoireDateAt(instant: SQL): SQL<string> {
  return sql<string>`(
  select ${dateInTimeZone(instant, sql`owner.time_zone`)}
  from grimoires as owned
  join users as owner on owner.id = owned.user_id
  where owned.id = "tasks"."grimoire_id"
)`;
}

// Today's date by the database's clock, as grimoireDateAt gives it.
const GRIMOIRE_TODAY: SQL<string> = grimoireDateAt(databaseInstant());

// The first date of the task's period that holds a local calendar date. Postgres
// starts a week on Monday, as periodOf does
// (src/rules/features/streaks/streaks.ts).
function periodStart(date: SQL): SQL<string> {
  return sql<string>`(case ${tasks.cadence}
    when 'weekly' then date_trunc('week', ${date}::timestamp)::date
    when 'monthly' then date_trunc('month', ${date}::timestamp)::date
    else ${date}::date
  end)`;
}

// Whether a task counts as checked off on a date of its grimoire's: a one-off
// task once checked off, and a recurring task only in its check-off period.
function checkedOffOnDate(date: SQL<string>): SQL<boolean> {
  const checkOffPeriod = periodStart(sql`${tasks.checkedOffOn}`);
  return sql<boolean>`(${tasks.checkedOff} and (not ${tasks.recurring} or ${checkOffPeriod} = ${periodStart(date)}))`;
}

// Whether a task counts as checked off now, by the database's clock.
const CHECKED_OFF_NOW: SQL<boolean> = checkedOffOnDate(GRIMOIRE_TODAY);

// Every tasks column, with checkedOff as it counts on some date.
type TaskColumns = Omit<
  ReturnType<typeof getTableColumns<typeof tasks>>,
  "checkedOff"
> & {
  readonly checkedOff: SQL<boolean>;
};

// Every tasks column, with checkedOff as it counts now, by the database's
// clock. Every read and write of tasks selects these, so a recurring task
// checked off on an earlier day is read and changed as unchecked.
const TASK_COLUMNS: TaskColumns = {
  ...getTableColumns(tasks),
  checkedOff: CHECKED_OFF_NOW.mapWith(Boolean),
};

// The date a check-off change saves: today for a check-off, and none for
// an uncheck.
function checkedOffOn({
  checkedOff,
}: {
  readonly checkedOff: boolean;
}): SQL<string> | null {
  if (checkedOff) {
    return GRIMOIRE_TODAY;
  }
  return null;
}

export {
  CHECKED_OFF_NOW,
  checkedOffOn,
  checkedOffOnDate,
  checkOffDay,
  dateInTimeZone,
  GRIMOIRE_TODAY,
  TASK_COLUMNS,
};
