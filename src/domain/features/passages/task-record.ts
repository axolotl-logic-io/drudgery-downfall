import { z } from "zod";
import { CADENCES } from "@/constants/features/streaks/streaks.ts";
import { PASSAGE_ID } from "@/domain/features/passages/passage.ts";
import { TASK_ID } from "@/domain/features/passages/task.ts";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";
import type { tasks } from "@/server/shared/db/tables/passages.ts";

const SAVED_INSTANT = z.union([
  z.date(),
  z.iso.datetime().transform((value) => new Date(value)),
]);

// A tasks row as passage_changes.inverse stores it, with every column. Make a
// new column optional here, because the rows saved before it lack it. A new
// timestamp also needs savedInstant in SAVED_ROW
// (src/server/features/passages/passage-inverse.ts).
const TASK_RECORD = z.object({
  id: TASK_ID,
  grimoireId: GRIMOIRE_ID,
  passageId: PASSAGE_ID,
  position: z.number().int(),
  text: z.string(),
  taskNumber: z.number().int().positive().nullable(),
  checkedOff: z.boolean(),
  checkedOffOn: z.iso.date().nullable(),
  recurring: z.boolean(),
  cadence: z.enum(CADENCES),
  createdAt: SAVED_INSTANT,
  movedAt: SAVED_INSTANT.nullable(),
  recurringSince: SAVED_INSTANT.nullable(),
} satisfies Record<keyof typeof tasks.$inferSelect, z.ZodType>);

export { SAVED_INSTANT, TASK_RECORD };
