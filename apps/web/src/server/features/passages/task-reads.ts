// A passage's tasks, for a page to read with the rest of what it shows.
import { and, eq, type SQL } from "drizzle-orm";
import type { Task } from "@/domain/features/passages/task.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { CHECKED_OFF_NOW } from "@/server/shared/db/grimoire-today.ts";
import { taskOpenTo } from "@/server/shared/db/owner-scope.ts";
import { readRows } from "@/server/shared/db/read-rows.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";

// The fields of a task that pages show, with checkedOff as it counts now. A
// read for another date gives its own checkedOff.
const TASK_FIELDS = {
  id: tasks.id,
  text: tasks.text,
  taskNumber: tasks.taskNumber,
  checkedOff: CHECKED_OFF_NOW,
  recurring: tasks.recurring,
  cadence: tasks.cadence,
  createdAt: tasks.createdAt,
} as const;

// The tasks of a query's `passages` row, in their saved order and as they count
// now, by the database's clock. A check-off depends on the grimoire's date, so
// keep the read until the grimoire's next midnight.
function tasksColumn(user: UserId): SQL<readonly Task[]> {
  return readRows(TASK_FIELDS, (select) =>
    select
      .from(tasks)
      .where(
        and(
          eq(tasks.passageId, passages.id),
          eq(tasks.grimoireId, passages.grimoireId),
          taskOpenTo(user),
        ),
      )
      .orderBy(tasks.position, tasks.id),
  );
}

export { TASK_FIELDS, tasksColumn };
