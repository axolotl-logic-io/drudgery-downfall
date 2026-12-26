import { and, not, type SQL, sql } from "drizzle-orm";
import type { OneOffTask } from "@/domain/features/inbox/inbox-task.ts";
import { PASSAGE_FIELDS } from "@/server/features/passages/passage-reads.ts";
import { TASK_FIELDS } from "@/server/features/passages/task-reads.ts";
import {
  activeTasks,
  OPEN_GRIMOIRES,
} from "@/server/shared/db/open-grimoires.ts";
import { readObject, readRows } from "@/server/shared/db/read-rows.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";

const ONE_OFF_FIELDS = {
  ...TASK_FIELDS,
  taskNumber: sql`${tasks.taskNumber}`.mapWith(tasks.taskNumber),
  checkedOff: tasks.checkedOff,
  passage: readObject(PASSAGE_FIELDS),
  grimoire: readObject({
    id: OPEN_GRIMOIRES.columns.id,
    name: OPEN_GRIMOIRES.columns.name,
  }),
} as const;

const ONE_OFFS_COLUMN: SQL<readonly OneOffTask[]> = readRows(
  ONE_OFF_FIELDS,
  (select) =>
    activeTasks(select, and(not(tasks.recurring), not(tasks.checkedOff))),
);

export { ONE_OFF_FIELDS, ONE_OFFS_COLUMN };
