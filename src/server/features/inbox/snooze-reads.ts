// The tasks the user snoozed today, as a column of Home's statement
// (src/server/features/home/home-reads.ts).
import { and, eq, type SQL, sql } from "drizzle-orm";
import type { InboxTaskAddress } from "@/domain/features/inbox/inbox-task.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { OPEN_GRIMOIRES } from "@/server/shared/db/open-grimoires.ts";
import { readRows } from "@/server/shared/db/read-rows.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";
import { taskSnoozes } from "@/server/shared/db/tables/task-snoozes.ts";

const SNOOZE_FIELDS = {
  grimoireId: OPEN_GRIMOIRES.columns.id,
  number: sql`${tasks.taskNumber}`.mapWith(Number),
} as const;

// A snooze counts on the date it was made, in the task's grimoire.
function snoozesColumn(user: UserId): SQL<readonly InboxTaskAddress[]> {
  return readRows(SNOOZE_FIELDS, (select) =>
    select
      .from(taskSnoozes)
      .innerJoin(tasks, eq(tasks.id, taskSnoozes.taskId))
      .innerJoin(
        OPEN_GRIMOIRES.table,
        eq(tasks.grimoireId, OPEN_GRIMOIRES.columns.id),
      )
      .where(
        and(
          eq(taskSnoozes.userId, user),
          eq(taskSnoozes.snoozedOn, OPEN_GRIMOIRES.columns.today),
        ),
      )
      .orderBy(OPEN_GRIMOIRES.columns.id, tasks.taskNumber),
  );
}

export { snoozesColumn };
