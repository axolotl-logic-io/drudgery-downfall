import {
  and,
  eq,
  gte,
  isNotNull,
  type SQL,
  sql,
  type WithSubquery,
} from "drizzle-orm";
import type { WatchedTask } from "@/domain/features/health/health.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { ME } from "@/server/features/health/account-parts.ts";
import {
  checkedOffOnDate,
  dateInTimeZone,
} from "@/server/shared/db/grimoire-today.ts";
import {
  inActiveGrimoire,
  inOpenGrimoire,
  OPEN_GRIMOIRES,
} from "@/server/shared/db/open-grimoires.ts";
import {
  type Row,
  readObject,
  readRows,
} from "@/server/shared/db/read-rows.ts";
import {
  type StatementPart,
  statementPart,
} from "@/server/shared/db/statement-part.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { grimoireMembers } from "@/server/shared/db/tables/grimoire-members.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";

const QUEST: typeof OPEN_GRIMOIRES.columns = OPEN_GRIMOIRES.columns;

// The longest period, a month, can start this many days before it ends, so
// check-offs this long before a user's health began can still save a
// period that ends after it.
const LONGEST_PERIOD_DAYS = 31;

// The days each task of an active quest was checked off, whoever did it,
// for replaying missed periods.
const CHECK_OFF_DAY_FIELDS = {
  questId: events.questId,
  source: events.source,
  days: sql<readonly string[]>`array_agg(coalesce(
    ${events.checkOffDay},
    ${dateInTimeZone(sql`${events.gainedAt}`, QUEST.timeZone)}
  )::text)`,
} as const;

const CHECK_OFF_DAYS: StatementPart<typeof CHECK_OFF_DAY_FIELDS> =
  statementPart("check_off_days", CHECK_OFF_DAY_FIELDS);

const CHECK_OFF_DAY_PARTS: readonly WithSubquery[] = [
  CHECK_OFF_DAYS.as((select) =>
    select
      .from(events)
      .innerJoin(OPEN_GRIMOIRES.table, eq(events.questId, QUEST.id))
      .where(
        and(
          inActiveGrimoire(events.questId),
          eq(events.event, "checking-off"),
          gte(
            events.gainedAt,
            sql`${ME.only.since} - make_interval(days => ${LONGEST_PERIOD_DAYS})`,
          ),
        ),
      )
      .groupBy(events.questId, events.source),
  ),
];

// A task, with the days it was checked off and whether it is done now. A
// recurring task checked off with no date saved isn't done. Only recurring
// tasks of active quests can miss a period.
const TASK_FACT_FIELDS = {
  quest: readObject({ id: QUEST.id, name: QUEST.name }),
  number: sql`${tasks.taskNumber}`.mapWith(tasks.taskNumber),
  list: tasks.listId,
  text: tasks.text,
  recurring: tasks.recurring,
  cadence: tasks.cadence,
  recurringSince: tasks.recurringSince,
  createdAt: tasks.createdAt,
  timeZone: QUEST.timeZone,
  watchedFrom:
    sql`greatest(${ME.only.since}, ${grimoireMembers.joinedAt}, ${tasks.movedAt})`.mapWith(
      grimoireMembers.joinedAt,
    ),
  done: sql<boolean>`coalesce(${checkedOffOnDate(QUEST.today)}, false)`,
  active: sql<boolean>`${QUEST.status} = 'active'`,
  checkOffDays: sql<
    readonly string[]
  >`case when ${tasks.recurring} then coalesce(${CHECK_OFF_DAYS.columns.days}, '{}') else '{}' end`,
} as const;

type TaskFactRow = Row<typeof TASK_FACT_FIELDS>;

// The tasks of quests open to the user, in Home's order.
function tasksColumn(user: UserId): SQL<readonly TaskFactRow[]> {
  return readRows(TASK_FACT_FIELDS, (select) =>
    select
      .from(tasks)
      .innerJoin(OPEN_GRIMOIRES.table, eq(tasks.questId, QUEST.id))
      .innerJoin(passages, eq(passages.id, tasks.listId))
      .leftJoin(
        grimoireMembers,
        and(
          eq(grimoireMembers.questId, QUEST.id),
          eq(grimoireMembers.userId, user),
        ),
      )
      .leftJoin(
        CHECK_OFF_DAYS.table,
        and(
          eq(CHECK_OFF_DAYS.columns.questId, QUEST.id),
          eq(CHECK_OFF_DAYS.columns.source, sql`${tasks.taskNumber}::text`),
        ),
      )
      .where(and(inOpenGrimoire(tasks.questId), isNotNull(tasks.taskNumber)))
      .orderBy(
        QUEST.createdAt,
        QUEST.id,
        passages.position,
        tasks.position,
        tasks.id,
      ),
  );
}

function watchedTasksOf(rows: readonly TaskFactRow[]): readonly WatchedTask[] {
  return rows.map(
    ({ number, recurring, cadence, recurringSince, ...task }) => ({
      ...task,
      key: `${task.quest.id} ${number}`,
      cadence: recurring ? cadence : undefined,
      recurringSince: recurringSince ?? undefined,
    }),
  );
}

export { CHECK_OFF_DAY_PARTS, tasksColumn, watchedTasksOf };
