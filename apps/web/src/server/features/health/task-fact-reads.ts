import { type SQL, sql } from "drizzle-orm";
import type { WatchedTask } from "@/domain/features/health/health.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { ANY_OPEN_GRIMOIRE } from "@/server/features/health/account-fact-reads.ts";
import {
  checkedOffOnDate,
  dateInTimeZone,
} from "@/server/shared/db/grimoire-today.ts";
import {
  type Row,
  readObject,
  readRowsSql,
} from "@/server/shared/db/read-rows.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { grimoireMembers } from "@/server/shared/db/tables/grimoire-members.ts";
import { quests } from "@/server/shared/db/tables/grimoires.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";
import { users } from "@/server/shared/db/tables/users.ts";

// The longest period, a month, can start this many days before it ends, so
// check-offs this long before a user's health began can still save a
// period that ends after it.
const LONGEST_PERIOD_DAYS = 31;

// The days each task of an active quest was checked off, whoever did it,
// for replaying missed periods.
const CHECK_OFF_DAY_PARTS: SQL = sql`
  check_off_days as (
    select ${events.questId}, ${events.source}, array_agg(coalesce(
      ${events.checkOffDay},
      ${dateInTimeZone(sql`${events.gainedAt}`, sql`q.time_zone`)}
    )::text) as days
    from ${events} join open_quest q on q.id = ${events.questId}
    where ${events.questId} = any(array(select id from open_quest where status = 'active'))
      and ${events.event} = 'checking-off'
      and ${events.gainedAt} >= (select since from me) - make_interval(days => ${LONGEST_PERIOD_DAYS})
    group by ${events.questId}, ${events.source}
  )`;

const DONE_TODAY: SQL<boolean> = checkedOffOnDate(sql`q.today`);

// A task, with the days it was checked off and whether it is done now. A
// recurring task checked off with no date saved isn't done. Only recurring
// tasks of active quests can miss a period.
const TASK_FACT_FIELDS = {
  quest: readObject({
    id: sql`q.id`.mapWith(quests.id),
    name: sql`q.name`.mapWith(quests.name),
  }),
  number: sql`${tasks.taskNumber}`.mapWith(tasks.taskNumber),
  list: tasks.listId,
  text: tasks.text,
  recurring: tasks.recurring,
  cadence: tasks.cadence,
  recurringSince: tasks.recurringSince,
  createdAt: tasks.createdAt,
  timeZone: sql`q.time_zone`.mapWith(users.timeZone),
  watchedFrom:
    sql`greatest(me.since, ${grimoireMembers.joinedAt}, ${tasks.movedAt})`.mapWith(
      grimoireMembers.joinedAt,
    ),
  done: sql<boolean>`coalesce(${DONE_TODAY}, false)`,
  active: sql<boolean>`q.status = 'active'`,
  checkOffDays: sql<
    readonly string[]
  >`case when ${tasks.recurring} then coalesce(d.days, '{}') else '{}' end`,
} as const;

type TaskFactRow = Row<typeof TASK_FACT_FIELDS>;

// The tasks of quests open to the user, in Home's order.
function tasksColumn(user: UserId): SQL<readonly TaskFactRow[]> {
  return readRowsSql(
    TASK_FACT_FIELDS,
    (columns) => sql`select ${columns}
    from ${tasks}
    join open_quest q on q.id = ${tasks.questId}
    join ${passages} on ${passages.id} = ${tasks.listId}
    cross join me
    left join ${grimoireMembers} on ${grimoireMembers.questId} = q.id
      and ${grimoireMembers.userId} = ${user}
    left join check_off_days d on d.quest_id = q.id
      and d.source = ${tasks.taskNumber}::text
    where ${tasks.questId} = ${ANY_OPEN_GRIMOIRE} and ${tasks.taskNumber} is not null
    order by q.created_at, q.id, ${passages.position}, ${tasks.position}, ${tasks.id}`,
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
