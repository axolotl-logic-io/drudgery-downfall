// Each Active quest's check-off history and recurring tasks, for Home's table
// of streaks across quests, as columns of Home's statement
// (src/server/features/home/home-reads.ts). The check-off that writes them
// is in src/server/features/streaks/streak-writes.ts.

import { type SQL, sql } from "drizzle-orm";
import { HISTORY_DAYS } from "@/constants/features/streaks/streaks.ts";
import type { StreakGrimoire } from "@/domain/features/streaks/streak-grimoire.ts";
import type { TaskHistory } from "@/domain/features/streaks/streaks.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import { ANY_ACTIVE_GRIMOIRE } from "@/server/features/home/home-parts.ts";
import { checkedOffOnDate } from "@/server/shared/db/grimoire-today.ts";
import { checkOffInGrimoireOpenTo } from "@/server/shared/db/owner-scope.ts";
import {
  type Row,
  readObject,
  readRowsSql,
} from "@/server/shared/db/read-rows.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { quests } from "@/server/shared/db/tables/grimoires.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";
import { users } from "@/server/shared/db/tables/users.ts";

// A recurring task, done or not on its quest's date.
const TRACKED_TASK_FIELDS = {
  number: sql`${tasks.taskNumber}`.mapWith(tasks.taskNumber),
  text: tasks.text,
  cadence: tasks.cadence,
  createdAt: tasks.createdAt,
  done: checkedOffOnDate(sql`q.today`),
} as const;

const RECURRING_FIELDS = {
  questId: sql`q.id`.mapWith(quests.id),
  name: sql`q.name`.mapWith(quests.name),
  timeZone: sql`q.time_zone`.mapWith(users.timeZone),
  today: sql<LocalDate>`q.today::text`,
  task: readObject(TRACKED_TASK_FIELDS),
} as const;

type RecurringRow = Row<typeof RECURRING_FIELDS>;

// The Active quests' recurring tasks. The quests are oldest first, and their
// tasks in list order across their task lists.
const RECURRING_COLUMN: SQL<readonly RecurringRow[]> = readRowsSql(
  RECURRING_FIELDS,
  (columns) => sql`select ${columns}
  from ${tasks}
  join open_quest q on q.id = ${tasks.questId}
  join ${passages} on ${passages.id} = ${tasks.listId}
  where ${tasks.questId} = ${ANY_ACTIVE_GRIMOIRE}
    and ${tasks.recurring} and ${tasks.taskNumber} is not null
  order by q.created_at, q.id, ${passages.position}, ${tasks.position}, ${tasks.id}`,
);

const CHECK_OFF_FIELDS = {
  questId: sql`quest_id`.mapWith(quests.id),
  source: sql`source`.mapWith(events.source),
  dates: sql<
    readonly LocalDate[]
  >`array_agg(distinct day::text order by day::text)`,
} as const;

type CheckOffRow = Row<typeof CHECK_OFF_FIELDS>;

// The dates each task of the Active quests was checked off on, in its owner's
// time zone, over the history's days up to now.
function checkOffsColumn(user: UserId): SQL<readonly CheckOffRow[]> {
  return readRowsSql(
    CHECK_OFF_FIELDS,
    (columns) => sql`select ${columns}
    from (
      select ${events.questId}, ${events.source},
             coalesce(${events.checkOffDay}, (${events.gainedAt} at time zone q.time_zone)::date) as day
      from ${events}
      join open_quest q on q.id = ${events.questId}
      where ${events.questId} = ${ANY_ACTIVE_GRIMOIRE}
        and ${checkOffInGrimoireOpenTo(user)}
        and ${events.gainedAt} >= (select now from me) - make_interval(days => ${HISTORY_DAYS + 1})
    ) found
    group by quest_id, source
    order by quest_id, source`,
  );
}

function toCheckOffs(rows: readonly CheckOffRow[]): TaskHistory["checkOffs"] {
  return rows
    .map(({ source, dates }) => ({ number: Number(source), dates }))
    .filter(({ number }) => Number.isInteger(number));
}

// Every Active quest open to the user that has a recurring task, oldest
// first, with those tasks and its check-off history.
function toStreakGrimoires(columns: {
  readonly recurring: readonly RecurringRow[];
  readonly checkOffs: readonly CheckOffRow[];
}): StreakGrimoire[] {
  const recurring = Map.groupBy(columns.recurring, ({ questId }) => questId);
  const checkOffs = Map.groupBy(columns.checkOffs, ({ questId }) => questId);
  return [...recurring].flatMap(([id, rows]) => {
    const [first] = rows;
    if (first === undefined) {
      return [];
    }
    const { name, today, timeZone } = first;
    return [
      {
        quest: { id, name },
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
