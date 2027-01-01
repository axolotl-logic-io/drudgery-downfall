import { and, eq, type SQL, sql } from "drizzle-orm";
import type { ItemId } from "@/domain/features/home/home-items.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { OPEN_GOALS } from "@/server/shared/db/open-goals.ts";
import { type Row, readRowsSql, selectNamed } from "@/server/shared/db/read-rows.ts";
import { passageSnoozes } from "@/server/shared/db/tables/passage-snoozes.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";
import { taskSnoozes } from "@/server/shared/db/tables/task-snoozes.ts";

const SNOOZE_FIELDS = { id: sql<ItemId>`snoozed.id` } as const;

/** The items that someone snoozed today. */
function snoozesColumn(user: UserId): SQL<readonly Row<typeof SNOOZE_FIELDS>[]> {
  const today = OPEN_GOALS.columns.today;
  const snoozedTasks = selectNamed({ id: tasks.id })
    .from(taskSnoozes)
    .innerJoin(tasks, eq(tasks.id, taskSnoozes.taskId))
    .innerJoin(OPEN_GOALS.table, eq(tasks.goalId, OPEN_GOALS.columns.id))
    .where(and(eq(taskSnoozes.userId, user), eq(taskSnoozes.snoozedOn, today)))
    .getSQL();
  const snoozedPassages = selectNamed({ id: passages.id })
    .from(passageSnoozes)
    .innerJoin(passages, eq(passages.id, passageSnoozes.passageId))
    .innerJoin(OPEN_GOALS.table, eq(passages.goalId, OPEN_GOALS.columns.id))
    .where(and(eq(passageSnoozes.userId, user), eq(passageSnoozes.snoozedOn, today)))
    .getSQL();
  return readRowsSql(
    SNOOZE_FIELDS,
    (columns) => sql`
      select ${columns} from (${snoozedTasks} union all ${snoozedPassages}) snoozed
      order by snoozed.id
    `,
  );
}

export { snoozesColumn };
