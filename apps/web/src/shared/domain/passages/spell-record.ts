import { z } from "zod";
import { ACTIVITY_PLAN } from "@/shared/domain/activities/activity-plan.ts";
import { GRIMOIRE_ID } from "@/shared/domain/ids.ts";
import { CADENCES } from "@/shared/domain/streaks/streaks.ts";
import { PASSAGE_ID } from "./passage.ts";
import { SPELL_DAY, SPELL_ID } from "./spell.ts";

const SAVED_INSTANT = z.union([
  z.date(),
  z.iso.datetime().transform((value) => new Date(value)),
]);

const SPELL_RECORD = z.object({
  id: SPELL_ID,
  questId: GRIMOIRE_ID,
  listId: PASSAGE_ID,
  position: z.number().int(),
  text: z.string(),
  taskNumber: z.number().int().positive().nullable(),
  checkedOff: z.boolean(),
  checkedOffOn: z.iso.date().nullable(),
  recurring: z.boolean(),
  cadence: z.enum(CADENCES),
  day: SPELL_DAY.nullable(),
  activity: ACTIVITY_PLAN.nullable().optional(),
  createdAt: SAVED_INSTANT,
  movedAt: SAVED_INSTANT.nullable().optional(),
  recurringSince: SAVED_INSTANT.nullable().optional(),
});

export { SAVED_INSTANT, SPELL_RECORD };
