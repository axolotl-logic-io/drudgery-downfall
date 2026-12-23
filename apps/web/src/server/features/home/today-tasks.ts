// Today's tasks in the user's scheduled passages, as a column of Home's
// statement (src/server/features/home/home-reads.ts). The schedules come
// from the read that every page's header makes, and todayPassages joins the
// two (src/components/features/schedules/today-passages.ts).
import { type SQL, sql } from "drizzle-orm";
import { z } from "zod";
import { ANY_ACTIVE_GRIMOIRE } from "@/server/features/home/home-parts.ts";
import { checkedOffOnDate } from "@/server/shared/db/grimoire-today.ts";
import { jsonRows } from "@/server/shared/db/one-statement.ts";
import {
  passageSchedules,
  passages,
  tasks,
} from "@/server/shared/db/tables/passages.ts";

// The tasks of the task passages scheduled on the user's weekday, in order,
// each checked off or not on its quest's date.
const TODAY_TASKS_COLUMN: SQL<unknown> = jsonRows(sql`(
  select ${tasks.id}, ${tasks.text}, ${tasks.listId} as "listId",
         ${checkedOffOnDate(sql`q.today`)} as "checkedOff"
  from ${tasks}
  join open_quest q on q.id = ${tasks.questId}
  where ${tasks.listId} = any(array(
    select ${passageSchedules.listId}
    from ${passageSchedules}
    join ${passages} on ${passages.id} = ${passageSchedules.listId}
    where ${passages.questId} = ${ANY_ACTIVE_GRIMOIRE} and ${passages.type} = 'task'
      and extract(dow from (select today from me)) = any(${passageSchedules.days})
  ))
  order by ${tasks.position}, ${tasks.id}
)`);

const TODAY_TASKS = z.array(
  z.object({
    id: z.string(),
    text: z.string(),
    listId: z.string(),
    checkedOff: z.boolean(),
  }),
);

type TodayTask = z.infer<typeof TODAY_TASKS>[number];

export type { TodayTask };
export { TODAY_TASKS, TODAY_TASKS_COLUMN };
