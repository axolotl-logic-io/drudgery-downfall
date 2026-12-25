import { and, not, type SQL, sql } from "drizzle-orm";
import type { OneOffTask } from "@/domain/features/inbox/inbox-task.ts";
import {
  activeTasks,
  OPEN_GRIMOIRES,
} from "@/server/shared/db/open-grimoires.ts";
import { readObject, readRows } from "@/server/shared/db/read-rows.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";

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

const ONE_OFFS_COLUMN: SQL<readonly OneOffTask[]> = readRows(
  ONE_OFF_FIELDS,
  (select) =>
    activeTasks(select, and(not(tasks.recurring), not(tasks.checkedOff))),
);

export { ONE_OFF_FIELDS, ONE_OFFS_COLUMN };
