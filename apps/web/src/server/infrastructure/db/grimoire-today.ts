// A quest's day starts at midnight in its owner's time zone (users.
// time_zone), for every member alike, and so do its weeks, from Sunday, and
// its months. Nothing runs at midnight: a recurring task stays checked off
// only in the day, week or month, by its cadence, that holds the date it
// was checked off (list_items.checked_off_on), so each read after that
// period finds it unchecked. Its check-off events stay, and give its
// streak.
//
// Reading the owner's time zone is a read across users that owner-scope
// allows: it names no one and reaches nothing else of the owner's.

import { getTableColumns, type SQL, sql } from "drizzle-orm";
import { databaseInstant } from "@/server/infrastructure/db/database-clock.ts";
import { spells } from "@/server/infrastructure/db/tables/passages.ts";

// The date of a timestamptz in the quest owner's time zone.
function dateInTimeZone(instant: SQL, timeZone: SQL): SQL<string> {
  return sql<string>`(${instant} at time zone ${timeZone})::date`;
}

// The date at an instant, a Postgres timestamptz, as a Postgres date in the
// time zone of the owner of the quest of the list_items row the query reads
// or writes. The outer column is written in full so it stays a correlated
// subquery.
function grimoireDateAt(instant: SQL): SQL<string> {
  return sql<string>`(
  select ${dateInTimeZone(instant, sql`owner.time_zone`)}
  from quests as owned
  join users as owner on owner.id = owned.user_id
  where owned.id = "list_items"."quest_id"
)`;
}

// Today's date by the database's clock, as questDateAt gives it.
const GRIMOIRE_TODAY: SQL<string> = grimoireDateAt(databaseInstant());

// Today's date by the database's clock in the time zone of the owner of
// the quest, for a row that isn't written yet.
function grimoireTodayOf(questId: string, now?: Date): SQL<string> {
  return sql<string>`(
  select ${dateInTimeZone(databaseInstant(now), sql`owner.time_zone`)}
  from quests as owned
  join users as owner on owner.id = owned.user_id
  where owned.id = ${questId}
)`;
}

// The Sunday of the week containing a local calendar date.
function sundayOf(date: SQL): SQL<string> {
  return sql<string>`(${date}::date - extract(dow from ${date}::date)::int)`;
}

function periodStart(date: SQL): SQL<string> {
  return sql<string>`(case ${spells.cadence}
    when 'weekly' then ${sundayOf(date)}
    when 'monthly' then date_trunc('month', ${date}::timestamp)::date
    else ${date}::date
  end)`;
}

// Whether a list item counts as checked off on a date of its quest's: a
// one-off task once checked off, and a recurring task only in its check-off
// period.
function checkedOffOnDate(date: SQL<string>): SQL<boolean> {
  return sql<boolean>`(${spells.checkedOff} and (not ${spells.recurring} or ${periodStart(sql`${spells.checkedOffOn}`)} = ${periodStart(date)}))`;
}

// Whether a list item counts as checked off now, by the database's clock.
const CHECKED_OFF_NOW: SQL<boolean> = checkedOffOnDate(GRIMOIRE_TODAY);

// Whether a list item counts as checked off at the instant now.
function checkedOffAt(now: Date): SQL<boolean> {
  return checkedOffOnDate(grimoireDateAt(databaseInstant(now)));
}

// Every list_items column, with checkedOff as it counts at some instant.
type SpellColumns = Omit<
  ReturnType<typeof getTableColumns<typeof spells>>,
  "checkedOff"
> & {
  readonly checkedOff: SQL<boolean>;
};

// Every list_items column, with checkedOff as it counts now, by the
// database's clock. Every write of list items selects these, so a recurring
// task checked off on an earlier day is changed as unchecked.
const SPELL_COLUMNS: SpellColumns = {
  ...getTableColumns(spells),
  checkedOff: CHECKED_OFF_NOW.mapWith(Boolean),
};

// Every list_items column, with checkedOff as it counts at the instant now,
// for a read of list items, so a recurring task checked off on an earlier
// day reads as unchecked.
function spellColumnsAt(now: Date): SpellColumns {
  return {
    ...getTableColumns(spells),
    checkedOff: checkedOffAt(now).mapWith(Boolean),
  };
}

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

export type { SpellColumns };
export {
  CHECKED_OFF_NOW,
  checkedOffAt,
  checkedOffOn,
  checkedOffOnDate,
  dateInTimeZone,
  GRIMOIRE_TODAY,
  grimoireTodayOf,
  SPELL_COLUMNS,
  spellColumnsAt,
  sundayOf,
};
