import { z } from "zod";
import { CADENCES } from "@/constants/features/streaks/streaks.ts";
import { PASSAGE_ID } from "@/domain/features/passages/passage.ts";
import { TASK_ID } from "@/domain/features/passages/task.ts";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";

const SAVED_INSTANT = z.union([
  z.date(),
  z.iso.datetime().transform((value) => new Date(value)),
]);

const TASK_RECORD = z.object({
  id: TASK_ID,
  questId: GRIMOIRE_ID,
  listId: PASSAGE_ID,
  position: z.number().int(),
  text: z.string(),
  taskNumber: z.number().int().positive().nullable(),
  checkedOff: z.boolean(),
  checkedOffOn: z.iso.date().nullable(),
  recurring: z.boolean(),
  cadence: z.enum(CADENCES),
  createdAt: SAVED_INSTANT,
  movedAt: SAVED_INSTANT.nullable().optional(),
  recurringSince: SAVED_INSTANT.nullable().optional(),
});

export { SAVED_INSTANT, TASK_RECORD };
