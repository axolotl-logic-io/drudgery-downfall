import { and, eq, gte, type SQL, sql } from "drizzle-orm";
import type { StreakGrimoire } from "@/domain/features/streaks/streak-grimoire.ts";
import type { TaskHistory } from "@/domain/features/streaks/streaks.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import { PASSAGE_FIELDS } from "@/server/features/passages/passage-reads.ts";
import {
  checkedOffOnDate,
  checkOffDay,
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
} from "@/server/shared/db/read-rows.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";
import { HISTORY_DAYS } from "@/shared/constants/streaks.ts";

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

const CHECK_OFF_DAY: SQL<string> = sql`${checkOffDay(OPEN_GRIMOIRES.columns.timeZone)}::text`;

const CHECK_OFF_FIELDS = {
  grimoireId: OPEN_GRIMOIRES.columns.id,
  source: events.source,
  dates: sql<
    readonly LocalDate[]
  >`array_agg(distinct ${CHECK_OFF_DAY} order by ${CHECK_OFF_DAY})`,
} as const;

type CheckOffRow = Row<typeof CHECK_OFF_FIELDS>;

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
