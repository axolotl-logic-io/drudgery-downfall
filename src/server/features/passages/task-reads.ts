import { and, eq, type SQL } from "drizzle-orm";
import type { Task } from "@/domain/features/passages/task.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { byTaskPriority } from "@/server/shared/db/by-priority.ts";
import { CHECKED_OFF_NOW } from "@/server/shared/db/grimoire-today.ts";
import { taskOpenTo } from "@/server/shared/db/owner-scope.ts";
import { readRows } from "@/server/shared/db/read-rows.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";

const TASK_FIELDS = {
  id: tasks.id,
  text: tasks.text,
  taskNumber: tasks.taskNumber,
  checkedOff: CHECKED_OFF_NOW,
  recurring: tasks.recurring,
  cadence: tasks.cadence,
  createdAt: tasks.createdAt,
} as const;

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
      .orderBy(byTaskPriority(user), tasks.position, tasks.id),
  );
}

export { TASK_FIELDS, tasksColumn };
