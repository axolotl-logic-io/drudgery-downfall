import { type SQL, sql } from "drizzle-orm";
import { z } from "zod";
import { CADENCES } from "@/constants/features/streaks/streaks.ts";
import type { WatchedTask } from "@/domain/features/health/health.ts";
import { PASSAGE_ID } from "@/domain/features/passages/passage.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { ANY_OPEN_GRIMOIRE } from "@/server/features/health/account-fact-reads.ts";
import {
  checkedOffOnDate,
  dateInTimeZone,
} from "@/server/shared/db/grimoire-today.ts";
import { JSON_INSTANT, jsonRows } from "@/server/shared/db/one-statement.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { grimoireMembers } from "@/server/shared/db/tables/grimoire-members.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";
import { parseGrimoireId } from "@/shared/text/ids.ts";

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

// The tasks of quests open to the user in Home's order, with the days each
// was checked off and whether it is done now. A recurring task checked off
// with no date saved isn't done. Only recurring tasks of active quests can
// miss a period.
function tasksColumn(user: UserId): SQL {
  return jsonRows(sql`(
    select q.id as "questId", q.name as "grimoireName", q.status,
           q.time_zone as "timeZone", ${tasks.taskNumber} as number,
           ${tasks.listId} as list, ${tasks.text}, ${tasks.recurring},
           ${tasks.cadence}, ${tasks.recurringSince} as "recurringSince",
           ${tasks.createdAt} as "createdAt",
           greatest(me.since, ${grimoireMembers.joinedAt}, ${tasks.movedAt}) as "watchedFrom",
           coalesce(${checkedOffOnDate(sql`q.today`)}, false) as done,
           case when ${tasks.recurring} then coalesce(d.days, '{}') else '{}' end as "checkOffDays"
    from ${tasks}
    join open_quest q on q.id = ${tasks.questId}
    join ${passages} on ${passages.id} = ${tasks.listId}
    cross join me
    left join ${grimoireMembers} on ${grimoireMembers.questId} = q.id
      and ${grimoireMembers.userId} = ${user}
    left join check_off_days d on d.quest_id = q.id
      and d.source = ${tasks.taskNumber}::text
    where ${tasks.questId} = ${ANY_OPEN_GRIMOIRE} and ${tasks.taskNumber} is not null
    order by q.created_at, q.id, ${passages.position}, ${tasks.position}, ${tasks.id}
  )`);
}

const TASK_ROWS = z.array(
  z.object({
    questId: z.string(),
    grimoireName: z.string(),
    status: z.string(),
    timeZone: z.string(),
    number: z.number(),
    list: z.string(),
    text: z.string(),
    recurring: z.boolean(),
    cadence: z.string(),
    recurringSince: JSON_INSTANT.nullable(),
    createdAt: JSON_INSTANT,
    watchedFrom: JSON_INSTANT,
    done: z.boolean(),
    checkOffDays: z.array(z.string()),
  }),
);

function cadenceOf(value: string): Cadence {
  return CADENCES.find((each) => each === value) ?? "daily";
}

function watchedTasksOf(
  rows: z.infer<typeof TASK_ROWS>,
): readonly WatchedTask[] {
  return rows.flatMap((row) => {
    const questId = parseGrimoireId(row.questId);
    const list = PASSAGE_ID.safeParse(row.list).data;
    if (questId === undefined || list === undefined) {
      return [];
    }
    let cadence: Cadence | undefined;
    if (row.recurring) {
      cadence = cadenceOf(row.cadence);
    }
    return [
      {
        key: `${row.questId} ${row.number}`,
        quest: { id: questId, name: row.grimoireName },
        list,
        text: row.text,
        cadence,
        recurringSince: row.recurringSince ?? undefined,
        createdAt: row.createdAt,
        timeZone: row.timeZone,
        watchedFrom: row.watchedFrom,
        done: row.done,
        active: row.status === "active",
        checkOffDays: row.checkOffDays,
      },
    ];
  });
}

export { CHECK_OFF_DAY_PARTS, TASK_ROWS, tasksColumn, watchedTasksOf };
