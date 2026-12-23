// Today's tasks in the user's scheduled passages, as a column of Home's
// statement (src/server/features/home/home-reads.ts). The schedules come
// from the read that every page's header makes, and todayPassages joins the
// two (src/components/features/schedules/today-passages.ts).
import { and, eq, type SQL, sql } from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import { checkedOffOnDate } from "@/server/shared/db/grimoire-today.ts";
import {
  inActiveGrimoire,
  OPEN_GRIMOIRES,
} from "@/server/shared/db/open-grimoires.ts";
import { type Row, readRows } from "@/server/shared/db/read-rows.ts";
import { isAnyOf } from "@/server/shared/db/statement-part.ts";
import {
  passageSchedules,
  passages,
  tasks,
} from "@/server/shared/db/tables/passages.ts";

// A task, checked off or not on its grimoire's date.
const TODAY_TASK_FIELDS = {
  id: tasks.id,
  text: tasks.text,
  passageId: tasks.passageId,
  checkedOff: checkedOffOnDate(OPEN_GRIMOIRES.columns.today),
} as const;

type TodayTask = Row<typeof TODAY_TASK_FIELDS>;

// The tasks of the task passages scheduled on the weekday of the user's date,
// in order.
function todayTasksColumn(today: SQL<string>): SQL<readonly TodayTask[]> {
  const scheduled = new QueryBuilder()
    .select({ id: passageSchedules.passageId })
    .from(passageSchedules)
    .innerJoin(passages, eq(passages.id, passageSchedules.passageId))
    .where(
      and(
        inActiveGrimoire(passages.grimoireId),
        eq(passages.type, "task"),
        sql`extract(dow from ${today}) = any(${passageSchedules.days})`,
      ),
    );
  return readRows(TODAY_TASK_FIELDS, (select) =>
    select
      .from(tasks)
      .innerJoin(
        OPEN_GRIMOIRES.table,
        eq(tasks.grimoireId, OPEN_GRIMOIRES.columns.id),
      )
      .where(isAnyOf(tasks.passageId, scheduled))
      .orderBy(tasks.position, tasks.id),
  );
}

export type { TodayTask };
export { todayTasksColumn };
