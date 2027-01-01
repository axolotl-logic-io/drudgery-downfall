import { sql } from "drizzle-orm";
import { PASSAGE_FIELDS } from "@/server/features/passages/passage-reads.ts";
import { TASK_FIELDS } from "@/server/features/passages/task-reads.ts";
import { OPEN_GOALS } from "@/server/shared/db/open-goals.ts";
import { readObject } from "@/server/shared/db/read-rows.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";

const ONE_OFF_FIELDS = {
  ...TASK_FIELDS,
  taskNumber: sql`${tasks.taskNumber}`.mapWith(tasks.taskNumber),
  checkedOff: tasks.checkedOff,
  passage: readObject(PASSAGE_FIELDS),
  goal: readObject({
    id: OPEN_GOALS.columns.id,
    name: OPEN_GOALS.columns.name,
  }),
} as const;

export { ONE_OFF_FIELDS };
