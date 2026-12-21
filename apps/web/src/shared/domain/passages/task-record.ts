import { z } from "zod";
import { GRIMOIRE_ID } from "@/shared/domain/ids.ts";
import { CADENCES } from "@/shared/domain/streaks/streaks.ts";
import { PASSAGE_ID } from "./passage.ts";
import { TASK_DAY, TASK_ID } from "./task.ts";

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
  day: TASK_DAY.nullable(),
  createdAt: SAVED_INSTANT,
  movedAt: SAVED_INSTANT.nullable().optional(),
  recurringSince: SAVED_INSTANT.nullable().optional(),
});

export { SAVED_INSTANT, TASK_RECORD };
