// Each Active grimoire's check-off history and recurring tasks, for Home's
// table of streaks across grimoires, as columns of Home's statement
// (src/server/features/home/home-reads.ts). The check-off that writes them is
// in src/server/features/streaks/streak-writes.ts.

import { and, eq, gte, isNotNull, type SQL, sql } from "drizzle-orm";
import { HISTORY_DAYS } from "@/constants/features/streaks/streaks.ts";
import type { StreakGrimoire } from "@/domain/features/streaks/streak-grimoire.ts";
import type { TaskHistory } from "@/domain/features/streaks/streaks.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import {
  checkedOffOnDate,
  dateInTimeZone,
} from "@/server/shared/db/grimoire-today.ts";
import {
  CLOCK,
  inActiveGrimoire,
  OPEN_GRIMOIRES,
} from "@/server/shared/db/open-grimoires.ts";
import { checkOffInGrimoireOpenTo } from "@/server/shared/db/owner-scope.ts";
import {
  type Row,
  readObject,
  readRows,
} from "@/server/shared/db/read-rows.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";

// A recurring task, done or not on its grimoire's date.
const TRACKED_TASK_FIELDS = {
  number: sql`${tasks.taskNumber}`.mapWith(tasks.taskNumber),
  text: tasks.text,
  cadence: tasks.cadence,
  createdAt: tasks.createdAt,
  recurringSince: tasks.recurringSince,
  done: checkedOffOnDate(OPEN_GRIMOIRES.columns.today),
} as const;

const RECURRING_FIELDS = {
  grimoireId: OPEN_GRIMOIRES.columns.id,
  name: OPEN_GRIMOIRES.columns.name,
  timeZone: OPEN_GRIMOIRES.columns.timeZone,
  today: sql<LocalDate>`${OPEN_GRIMOIRES.columns.today}::text`,
  task: readObject(TRACKED_TASK_FIELDS),
} as const;

type RecurringRow = Row<typeof RECURRING_FIELDS>;

// The Active grimoires' recurring tasks. The grimoires are oldest first, and
// their tasks in passage order across their task passages.
const RECURRING_COLUMN: SQL<readonly RecurringRow[]> = readRows(
  RECURRING_FIELDS,
  (select) =>
    select
      .from(tasks)
      .innerJoin(
        OPEN_GRIMOIRES.table,
        eq(tasks.grimoireId, OPEN_GRIMOIRES.columns.id),
      )
      .innerJoin(passages, eq(passages.id, tasks.passageId))
      .where(
        and(
          inActiveGrimoire(tasks.grimoireId),
          tasks.recurring,
          isNotNull(tasks.taskNumber),
        ),
      )
      .orderBy(
        OPEN_GRIMOIRES.columns.createdAt,
        OPEN_GRIMOIRES.columns.id,
        passages.position,
        tasks.position,
        tasks.id,
      ),
);

const GAINED_ON: SQL<string> = dateInTimeZone(
  sql`${events.gainedAt}`,
  OPEN_GRIMOIRES.columns.timeZone,
);
const CHECK_OFF_DAY: SQL<string> = sql`coalesce(${events.checkOffDay}, ${GAINED_ON})::text`;

const CHECK_OFF_FIELDS = {
  grimoireId: OPEN_GRIMOIRES.columns.id,
  source: events.source,
  dates: sql<
    readonly LocalDate[]
  >`array_agg(distinct ${CHECK_OFF_DAY} order by ${CHECK_OFF_DAY})`,
} as const;

type CheckOffRow = Row<typeof CHECK_OFF_FIELDS>;

// The dates each task of the Active grimoires was checked off on, in its
// owner's time zone, over the history's days up to now.
function checkOffsColumn(user: UserId): SQL<readonly CheckOffRow[]> {
  const start = sql`${CLOCK.only.now} - make_interval(days => ${HISTORY_DAYS + 1})`;
  return readRows(CHECK_OFF_FIELDS, (select) =>
    select
      .from(events)
      .innerJoin(
        OPEN_GRIMOIRES.table,
        eq(events.grimoireId, OPEN_GRIMOIRES.columns.id),
      )
      .where(
        and(
          inActiveGrimoire(events.grimoireId),
          checkOffInGrimoireOpenTo(user),
          gte(events.gainedAt, start),
        ),
      )
      .groupBy(OPEN_GRIMOIRES.columns.id, events.source)
      .orderBy(OPEN_GRIMOIRES.columns.id, events.source),
  );
}

function toCheckOffs(rows: readonly CheckOffRow[]): TaskHistory["checkOffs"] {
  return rows
    .map(({ source, dates }) => ({ number: Number(source), dates }))
    .filter(({ number }) => Number.isInteger(number));
}

// Every Active grimoire open to the user that has a recurring task, oldest
// first, with those tasks and its check-off history.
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
          checkOffs: toCheckOffs(checkOffs.get(id) ?? []),
        },
        tasks: rows.map(({ task }) => task),
      },
    ];
  });
}

export {
  checkOffsColumn,
  RECURRING_COLUMN,
  TRACKED_TASK_FIELDS,
  toStreakGrimoires,
};
