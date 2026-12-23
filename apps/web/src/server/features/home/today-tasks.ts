// Today's tasks in the user's scheduled passages, as a column of Home's
// statement (src/server/features/home/home-reads.ts). The schedules come
// from the read that every page's header makes, and todayPassages joins the
// two (src/components/features/schedules/today-passages.ts).
import { type SQL, sql } from "drizzle-orm";
import { ANY_ACTIVE_GRIMOIRE } from "@/server/features/home/home-parts.ts";
import { checkedOffOnDate } from "@/server/shared/db/grimoire-today.ts";
import { type Row, readRowsSql } from "@/server/shared/db/read-rows.ts";
import {
  passageSchedules,
  passages,
  tasks,
} from "@/server/shared/db/tables/passages.ts";

// A task, checked off or not on its quest's date.
const TODAY_TASK_FIELDS = {
  id: tasks.id,
  text: tasks.text,
  listId: tasks.listId,
  checkedOff: checkedOffOnDate(sql`q.today`),
} as const;

type TodayTask = Row<typeof TODAY_TASK_FIELDS>;

// The tasks of the task passages scheduled on the user's weekday, in order.
const TODAY_TASKS_COLUMN: SQL<readonly TodayTask[]> = readRowsSql(
  TODAY_TASK_FIELDS,
  (columns) => sql`select ${columns}
  from ${tasks}
  join open_quest q on q.id = ${tasks.questId}
  where ${tasks.listId} = any(array(
    select ${passageSchedules.listId}
    from ${passageSchedules}
    join ${passages} on ${passages.id} = ${passageSchedules.listId}
    where ${passages.questId} = ${ANY_ACTIVE_GRIMOIRE} and ${passages.type} = 'task'
      and extract(dow from (select today from me)) = any(${passageSchedules.days})
  ))
  order by ${tasks.position}, ${tasks.id}`,
);

export type { TodayTask };
export { TODAY_TASKS_COLUMN };
