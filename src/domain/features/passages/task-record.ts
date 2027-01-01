import { z } from "zod";
import { LABEL_ID } from "@/domain/features/passages/label.ts";
import { PASSAGE_ID } from "@/domain/features/passages/passage.ts";
import { TASK_ID } from "@/domain/features/passages/task.ts";
import { GOAL_ID } from "@/domain/shared/ids.ts";
import type { tasks } from "@/server/shared/db/tables/passages.ts";
import { EVERY_DAY } from "@/shared/constants/schedules.ts";
import { CADENCES } from "@/shared/constants/streaks.ts";

const SAVED_INSTANT = z.union([z.date(), z.iso.datetime().transform((value) => new Date(value))]);

const TASK_RECORD = z.object({
  id: TASK_ID,
  goalId: GOAL_ID,
  passageId: PASSAGE_ID,
  labelId: LABEL_ID.nullable().default(null),
  position: z.number().int(),
  text: z.string(),
  taskNumber: z.number().int().positive().nullable(),
  checkedOff: z.boolean(),
  checkedOffOn: z.iso.date().nullable(),
  recurring: z.boolean(),
  // Undo steps saved before schedules have neither days nor an aim.
  days: z.array(z.number().int()).default([...EVERY_DAY]),
  aimTimes: z.number().int().default(1),
  cadence: z.enum(CADENCES),
  createdAt: SAVED_INSTANT,
  movedAt: SAVED_INSTANT.nullable(),
  recurringSince: SAVED_INSTANT.nullable(),
  scheduledSince: SAVED_INSTANT.nullable().default(null),
} satisfies Record<keyof typeof tasks.$inferSelect, z.ZodType>);

export { SAVED_INSTANT, TASK_RECORD };
