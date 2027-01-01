import { sql } from "drizzle-orm";
import { TASK_LABEL } from "@/server/features/passages/label-reads.ts";
import {
  CHECKED_OFF_NOW,
  GOAL_TODAY,
  timesInPeriod,
  timesOnDate,
} from "@/server/shared/db/goal-today.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";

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

export { TASK_FIELDS };
