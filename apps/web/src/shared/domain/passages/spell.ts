import { z } from "zod";
import { ACTIVITY_REQUEST } from "@/shared/domain/activities/activity-plan.ts";
import { GRIMOIRE_ID } from "@/shared/domain/ids.ts";
import { CADENCES } from "@/shared/domain/streaks/streaks.ts";
import { PASSAGE_ID } from "./passage.ts";

const SPELL_ID = z.guid().toLowerCase().brand<"SpellId">();
type SpellId = z.infer<typeof SPELL_ID>;

// A date's calendar day, such as 2026-12-03.
const SPELL_DAY = z.iso.date();

// How many list items a split can make from one.
const SPLIT_PARTS = { min: 2, max: 20 } as const;

const SPELL_CHANGE = z.discriminatedUnion("kind", [
  // A new list item, with an optional day for a date or cadence for a task.
  // A Schedule passage's new activity has its plan.
  z.object({
    kind: z.literal("add"),
    text: z.string(),
    day: SPELL_DAY.optional(),
    cadence: z.enum(CADENCES).optional(),
    activity: ACTIVITY_REQUEST.optional(),
  }),
  z.object({ kind: z.literal("undo"), version: z.number().int().positive() }),
  z.object({ kind: z.literal("redo"), version: z.number().int().positive() }),
  // A text edit can also set a task's cadence. Omit it to keep the cadence.
  z.object({
    kind: z.literal("edit"),
    id: SPELL_ID,
    text: z.string(),
    cadence: z.enum(CADENCES).nullable().optional(),
  }),
  // A date's text and day changed together, as Change date saves them.
  z.object({
    kind: z.literal("date"),
    id: SPELL_ID,
    text: z.string(),
    day: SPELL_DAY,
  }),
  // An activity's name and plan changed together, as Edit activity saves
  // them. The activity keeps its color.
  z.object({
    kind: z.literal("activity"),
    id: SPELL_ID,
    text: z.string(),
    activity: ACTIVITY_REQUEST,
  }),
  // A list item replaced by its parts, in its place: the first part keeps
  // the item, and the rest are new list items after it.
  z.object({
    kind: z.literal("split"),
    id: SPELL_ID,
    texts: z.array(z.string()).min(SPLIT_PARTS.min).max(SPLIT_PARTS.max),
  }),
  z.object({
    kind: z.literal("check"),
    id: SPELL_ID,
    checkedOff: z.boolean(),
  }),
  z.object({ kind: z.literal("remove"), id: SPELL_ID }),
  // A list item moved to another list, just before the spell before, or to
  // its end when before is omitted or no longer in it; into a Dates list, as
  // a date on day, or today without one.
  z.object({
    kind: z.literal("move"),
    id: SPELL_ID,
    destination: PASSAGE_ID,
    destinationGrimoire: GRIMOIRE_ID.optional(),
    day: SPELL_DAY.optional(),
    before: SPELL_ID.optional(),
  }),
  z.object({
    kind: z.literal("place"),
    id: SPELL_ID,
    before: SPELL_ID.optional(),
  }),
]);

type SpellChange = z.infer<typeof SPELL_CHANGE>;

const PASSAGE_CHANGE_REQUEST = z.object({
  questId: GRIMOIRE_ID,
  listId: PASSAGE_ID,
  change: SPELL_CHANGE,
});
type PassageChangeRequest = z.infer<typeof PASSAGE_CHANGE_REQUEST>;
type PassageHistoryRequest = Pick<
  PassageChangeRequest,
  "questId" | "listId"
> & {
  readonly change: Extract<SpellChange, { kind: "undo" | "redo" }>;
};

export type {
  PassageChangeRequest,
  PassageHistoryRequest,
  SpellChange,
  SpellId,
};
export {
  PASSAGE_CHANGE_REQUEST,
  SPELL_CHANGE,
  SPELL_DAY,
  SPELL_ID,
  SPLIT_PARTS,
};
