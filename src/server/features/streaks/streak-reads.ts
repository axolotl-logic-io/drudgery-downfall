import { and, eq, gte, type SQL, sql } from "drizzle-orm";
import type { TaskYear } from "@/domain/features/streaks/consistency.ts";
import type { StreakGrimoire } from "@/domain/features/streaks/streak-grimoire.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import { PASSAGE_FIELDS } from "@/server/features/passages/passage-reads.ts";
import {
  checkedOffOnDate,
  checkOffDay,
  dateInTimeZone,
  periodStart,
} from "@/server/shared/db/grimoire-today.ts";
import {
  activeTasks,
  CLOCK,
  inActiveGrimoire,
  OPEN_GRIMOIRES,
} from "@/server/shared/db/open-grimoires.ts";
import { checkOffInGrimoireOpenTo } from "@/server/shared/db/owner-scope.ts";
import {
  type Row,
  readObject,
  readRows,
  readRowsSql,
  selectNamed,
} from "@/server/shared/db/read-rows.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";
import {
  RECENT_PERIODS,
  YEAR_PERIODS,
} from "@/shared/constants/consistency.ts";
import {
  HISTORY_DAYS,
  STREAK_TABLE_PERIODS,
} from "@/shared/constants/streaks.ts";
import { DAYS_PER_WEEK, MONTHS_PER_YEAR } from "@/shared/constants/time.ts";

const TRACKED_TASK_FIELDS = {
  id: tasks.id,
  number: sql`${tasks.taskNumber}`.mapWith(tasks.taskNumber),
  text: tasks.text,
  cadence: tasks.cadence,
  createdAt: tasks.createdAt,
  recurringSince: tasks.recurringSince,
  done: checkedOffOnDate(OPEN_GRIMOIRES.columns.today),
  passage: readObject(PASSAGE_FIELDS),
} as const;

const RECURRING_FIELDS = {
  grimoireId: OPEN_GRIMOIRES.columns.id,
  name: OPEN_GRIMOIRES.columns.name,
  timeZone: OPEN_GRIMOIRES.columns.timeZone,
  today: sql<LocalDate>`${OPEN_GRIMOIRES.columns.today}::text`,
  task: readObject(TRACKED_TASK_FIELDS),
} as const;

type RecurringRow = Row<typeof RECURRING_FIELDS>;

const RECURRING_COLUMN: SQL<readonly RecurringRow[]> = readRows(
  RECURRING_FIELDS,
  (select) => activeTasks(select, tasks.recurring),
);

const MONDAY_TO_SUNDAY = Array.from(
  { length: DAYS_PER_WEEK },
  (_, place) => place + 1,
);

const WEEKDAY_COUNTS: SQL<readonly number[]> = sql`array[${sql.join(
  MONDAY_TO_SUNDAY.map(
    (weekday) =>
      sql`count(*) filter (where ranked.in_year and extract(isodow from ranked.day) = ${weekday})`,
  ),
  sql`, `,
)}]::integer[]`;

const CHECK_OFF_FIELDS = {
  grimoireId: sql<GrimoireId>`ranked.grimoire`,
  number: sql<number>`ranked.number`,
  dates: sql<
    readonly LocalDate[]
  >`coalesce(array_agg(ranked.period::text order by ranked.period) filter (where ranked.age between 0 and ${STREAK_TABLE_PERIODS - 1}), '{}')`,
  earlierStreak: sql<number>`(count(*) filter (where ranked.age = ranked.place + ${STREAK_TABLE_PERIODS - 1}))::integer`,
  weekdays: WEEKDAY_COUNTS,
  recent: sql<
    readonly number[]
  >`coalesce(array_agg(ranked.age order by ranked.age) filter (where ranked.in_year and ranked.age < ${RECENT_PERIODS}), '{}')`,
  oldest: sql<number | null>`max(ranked.age) filter (where ranked.in_year)`,
} as const;

type CheckOffRow = Row<typeof CHECK_OFF_FIELDS>;

const TIME_ZONE: SQL = sql`${OPEN_GRIMOIRES.columns.timeZone}`;
const CHECK_OFF_DAY: SQL<string> = checkOffDay(TIME_ZONE);
const PERIOD: SQL<string> = periodStart(CHECK_OFF_DAY);
const CURRENT_PERIOD: SQL<string> = periodStart(OPEN_GRIMOIRES.columns.today);

function monthNumber(date: SQL): SQL {
  return sql`(extract(year from ${date}) * ${MONTHS_PER_YEAR} + extract(month from ${date}))`;
}

// How many periods ago a period was.
function periodAge(start: SQL): SQL<number> {
  return sql`(case ${tasks.cadence}
    when 'weekly' then (${CURRENT_PERIOD} - ${start}) / ${DAYS_PER_WEEK}
    when 'monthly'
      then (${monthNumber(CURRENT_PERIOD)} - ${monthNumber(start)})::integer
    else ${CURRENT_PERIOD} - ${start}
  end)`;
}

// A late mark for a week or month happened on the day that it was made, though
// it counts for the period that it was made for.
const DAY_DONE: SQL<string> = sql`(case
  when ${tasks.cadence} <> 'daily' and ${events.recordedAt} > ${events.gainedAt}
    then ${dateInTimeZone(sql`${events.recordedAt}`, TIME_ZONE)}
  else ${CHECK_OFF_DAY}
end)`;

const FIRST_AGE: SQL<number> = periodAge(
  periodStart(
    dateInTimeZone(
      sql`greatest(${tasks.createdAt}, ${tasks.recurringSince})`,
      TIME_ZONE,
    ),
  ),
);

// The year starts when the task first repeated, or at the earliest square that
// the table let someone fill in before then.
const YEAR_SPAN: SQL<number> = sql`least(
  case ${tasks.cadence}
    when 'weekly' then ${YEAR_PERIODS.weekly}
    when 'monthly' then ${YEAR_PERIODS.monthly}
    else ${YEAR_PERIODS.daily}
  end::integer,
  ${FIRST_AGE} + ${STREAK_TABLE_PERIODS}
)`;

// Home shows only the last few periods, so the database counts the rest of a
// streak instead of sending its days. In a run of periods with none missed, age
// and place rise together. The year counts the unfinished period only when it
// is done.
function checkOffsColumn(user: UserId): SQL<readonly CheckOffRow[]> {
  const start = sql`${CLOCK.only.now} - make_interval(days => ${HISTORY_DAYS + 1})`;
  const done = selectNamed({
    grimoire: OPEN_GRIMOIRES.columns.id,
    number: tasks.taskNumber,
    period: PERIOD,
    age: periodAge(PERIOD),
    day: DAY_DONE,
    span: YEAR_SPAN,
  })
    .from(events)
    .innerJoin(
      OPEN_GRIMOIRES.table,
      eq(events.grimoireId, OPEN_GRIMOIRES.columns.id),
    )
    .innerJoin(
      tasks,
      and(
        eq(tasks.grimoireId, events.grimoireId),
        eq(sql`${tasks.taskNumber}::text`, events.source),
      ),
    )
    .where(
      and(
        inActiveGrimoire(events.grimoireId),
        checkOffInGrimoireOpenTo(user),
        gte(events.gainedAt, start),
        tasks.recurring,
      ),
    )
    .getSQL();
  return readRowsSql(
    CHECK_OFF_FIELDS,
    (columns) => sql`
      with done as (${done}),
      ranked as (
        select grimoire, number, period, age, day,
          row_number() over (
            partition by grimoire, number, age >= ${STREAK_TABLE_PERIODS}
            order by age
          ) as place,
          age between 0 and span - 1 + (
            not bool_or(age = 0) over (partition by grimoire, number)
          )::integer as in_year
        from (
          select grimoire, number, period, age, span, min(day) as day
          from done
          group by grimoire, number, period, age, span
        ) as period
      )
      select ${columns} from ranked
      group by ranked.grimoire, ranked.number
      order by ranked.grimoire, ranked.number
    `,
  );
}

function toStreakGrimoires(columns: {
  readonly recurring: readonly RecurringRow[];
  readonly checkOffs: readonly CheckOffRow[];
}): StreakGrimoire[] {
  const recurring = Map.groupBy(
    columns.recurring,
    ({ grimoireId }) => grimoireId,
  );
  const checkOffs = Map.groupBy(
    columns.checkOffs,
    ({ grimoireId }) => grimoireId,
  );
  return [...recurring].flatMap(([id, rows]) => {
    const [first] = rows;
    if (first === undefined) {
      return [];
    }
    const { name, today, timeZone } = first;
    return [
      {
        grimoire: { id, name },
        history: {
          today,
          timeZone,
          checkOffs: (checkOffs.get(id) ?? []).map(
            ({ number, dates, earlierStreak }) => ({
              number,
              dates,
              earlierStreak,
            }),
          ),
        },
        tasks: rows.map(({ task }) => task),
      },
    ];
  });
}

function toTaskYears(checkOffs: readonly CheckOffRow[]): TaskYear[] {
  return checkOffs.map(({ grimoireId, number, weekdays, recent, oldest }) => ({
    grimoireId,
    number,
    weekdays,
    recent,
    oldest,
  }));
}

export {
  checkOffsColumn,
  RECURRING_COLUMN,
  TRACKED_TASK_FIELDS,
  toStreakGrimoires,
  toTaskYears,
};
