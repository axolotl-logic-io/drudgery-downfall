import { and, eq, type SQL, sql } from "drizzle-orm";
import type { Task } from "@/domain/features/passages/task.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { TASK_LABEL } from "@/server/features/passages/label-reads.ts";
import {
  CHECKED_OFF_NOW,
  GOAL_TODAY,
  timesInPeriod,
  timesOnDate,
} from "@/server/shared/db/goal-today.ts";
import { taskOpenTo } from "@/server/shared/db/owner-scope.ts";
import { readRows } from "@/server/shared/db/read-rows.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";

const TASK_FIELDS = {
  id: tasks.id,
  text: tasks.text,
  taskNumber: tasks.taskNumber,
  checkedOff: CHECKED_OFF_NOW,
  recurring: tasks.recurring,
  days: tasks.days,
  aimTimes: tasks.aimTimes,
  cadence: tasks.cadence,
  timesToday: sql<number>`(case when ${tasks.recurring} then ${timesOnDate(GOAL_TODAY)} else 0 end)`,
  timesInPeriod: sql<number>`(case when ${tasks.recurring} then ${timesInPeriod(GOAL_TODAY)} else 0 end)`,
  createdAt: tasks.createdAt,
  label: TASK_LABEL,
} as const;

function tasksColumn(user: UserId): SQL<readonly Task[]> {
  return readRows(TASK_FIELDS, (select) =>
    select
      .from(tasks)
      .where(
        and(eq(tasks.passageId, passages.id), eq(tasks.goalId, passages.goalId), taskOpenTo(user)),
      )
      .orderBy(tasks.position, tasks.id),
  );
}

export { TASK_FIELDS, tasksColumn };
