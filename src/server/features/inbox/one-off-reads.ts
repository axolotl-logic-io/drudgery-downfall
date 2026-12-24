// The unfinished tasks that don't repeat, for the Inbox, as a column of Home's
// statement (src/server/features/home/home-reads.ts). The recurring ones come
// from src/server/features/streaks/streak-reads.ts.
import { and, eq, isNotNull, not, type SQL, sql } from "drizzle-orm";
import type { OneOffTask } from "@/domain/features/inbox/inbox-task.ts";
import {
  inActiveGrimoire,
  OPEN_GRIMOIRES,
} from "@/server/shared/db/open-grimoires.ts";
import { readObject, readRows } from "@/server/shared/db/read-rows.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";

const ONE_OFF_FIELDS = {
  id: tasks.id,
  passageId: tasks.passageId,
  number: sql`${tasks.taskNumber}`.mapWith(tasks.taskNumber),
  text: tasks.text,
  grimoire: readObject({
    id: OPEN_GRIMOIRES.columns.id,
    name: OPEN_GRIMOIRES.columns.name,
  }),
} as const;

// The Active grimoires' one-off tasks that aren't checked off. The grimoires are
// oldest first, and their tasks in passage order.
const ONE_OFFS_COLUMN: SQL<readonly OneOffTask[]> = readRows(
  ONE_OFF_FIELDS,
  (select) =>
    select
      .from(tasks)
      .innerJoin(
        OPEN_GRIMOIRES.table,
        eq(tasks.grimoireId, OPEN_GRIMOIRES.columns.id),
      )
      .innerJoin(passages, eq(passages.id, tasks.passageId))
      .where(
        and(
          inActiveGrimoire(tasks.grimoireId),
          not(tasks.recurring),
          not(tasks.checkedOff),
          isNotNull(tasks.taskNumber),
        ),
      )
      .orderBy(
        OPEN_GRIMOIRES.columns.createdAt,
        OPEN_GRIMOIRES.columns.id,
        passages.position,
        tasks.position,
        tasks.id,
      ),
);

export { ONE_OFF_FIELDS, ONE_OFFS_COLUMN };
