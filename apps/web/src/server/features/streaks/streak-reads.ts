// Each Active quest's check-off history and recurring tasks, for Home's table
// of streaks across quests, as columns of Home's statement
// (src/server/features/home/home-reads.ts). The check-off that writes them
// is in src/server/features/streaks/streak-writes.ts.

import { type SQL, sql } from "drizzle-orm";
import { z } from "zod";
import {
  CADENCES,
  HISTORY_DAYS,
} from "@/constants/features/streaks/streaks.ts";
import type { StreakGrimoire } from "@/domain/features/streaks/streak-grimoire.ts";
import type { TaskHistory } from "@/domain/features/streaks/streaks.ts";
import { GRIMOIRE_ID, type UserId } from "@/domain/shared/ids.ts";
import { ANY_ACTIVE_GRIMOIRE } from "@/server/features/home/home-parts.ts";
import { checkedOffOnDate } from "@/server/shared/db/grimoire-today.ts";
import { JSON_INSTANT, jsonRows } from "@/server/shared/db/one-statement.ts";
import { checkOffInGrimoireOpenTo } from "@/server/shared/db/owner-scope.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";

// The Active quests' recurring tasks, each done or not on its quest's date.
// The quests are oldest first, and their tasks in list order across their
// task lists.
const RECURRING_COLUMN: SQL<unknown> = jsonRows(sql`(
  select q.id as "questId", q.name, q.time_zone as "timeZone",
         q.today::text as today, ${tasks.taskNumber} as number, ${tasks.text},
         ${tasks.cadence}, ${tasks.createdAt} as "createdAt",
         ${checkedOffOnDate(sql`q.today`)} as done
  from ${tasks}
  join open_quest q on q.id = ${tasks.questId}
  join ${passages} on ${passages.id} = ${tasks.listId}
  where ${tasks.questId} = ${ANY_ACTIVE_GRIMOIRE}
    and ${tasks.recurring} and ${tasks.taskNumber} is not null
  order by q.created_at, q.id, ${passages.position}, ${tasks.position}, ${tasks.id}
)`);

// The dates each task of the Active quests was checked off on, in its owner's
// time zone, over the history's days up to now.
function checkOffsColumn(user: UserId): SQL<unknown> {
  return jsonRows(sql`(
    select quest_id as "questId", source,
           array_agg(distinct day::text order by day::text) as dates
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
    order by quest_id, source
  )`);
}

const RECURRING = z.array(
  z.object({
    questId: GRIMOIRE_ID,
    name: z.string(),
    timeZone: z.string(),
    today: z.string(),
    number: z.number(),
    text: z.string(),
    cadence: z.enum(CADENCES),
    createdAt: JSON_INSTANT,
    done: z.boolean(),
  }),
);

const CHECK_OFFS = z.array(
  z.object({
    questId: GRIMOIRE_ID,
    source: z.string().nullable(),
    dates: z.array(z.string()),
  }),
);

function toCheckOffs(
  rows: z.infer<typeof CHECK_OFFS>,
): TaskHistory["checkOffs"] {
  return rows
    .map(({ source, dates }) => ({ number: Number(source), dates }))
    .filter(({ number }) => Number.isInteger(number));
}

// Every Active quest open to the user that has a recurring task, oldest
// first, with those tasks and its check-off history.
function toStreakGrimoires(columns: {
  readonly recurring: unknown;
  readonly checkOffs: unknown;
}): StreakGrimoire[] {
  const recurring = Map.groupBy(
    RECURRING.parse(columns.recurring),
    ({ questId }) => questId,
  );
  const checkOffs = Map.groupBy(
    CHECK_OFFS.parse(columns.checkOffs),
    ({ questId }) => questId,
  );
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
        tasks: rows.map(({ number, text, cadence, createdAt, done }) => ({
          number,
          text,
          cadence,
          createdAt,
          done,
        })),
      },
    ];
  });
}

export { checkOffsColumn, RECURRING_COLUMN, toStreakGrimoires };
