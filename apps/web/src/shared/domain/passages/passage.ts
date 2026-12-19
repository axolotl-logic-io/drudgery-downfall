import { z } from "zod";
import { ESSAY_WORD_GOAL } from "@/shared/domain/essays/essay-goal.ts";

const PASSAGE_WORD_MAX = 80;
const SPELL_LINE_MAX = 200;
const QUICK_NOTE_MAX = 1000;
const LINE_BREAK = /[\r\n\u2028\u2029]/u;
const PASSAGE_WORD = z
  .string()
  .trim()
  .min(1)
  .max(PASSAGE_WORD_MAX)
  .refine((value) => !LINE_BREAK.test(value), "Use one line.");
const PASSAGE_ID = z.guid().toLowerCase().brand<"PassageId">();
type PassageId = z.infer<typeof PASSAGE_ID>;

// Editable passages give their spells the passage's kind. Spells move
// among these kinds, and a passage can change from one to another.
const SPELL_PASSAGE_KIND = z.enum([
  "plain",
  "task",
  "quick-note",
  "tally",
  "date",
]);
type SpellPassageKind = z.infer<typeof SPELL_PASSAGE_KIND>;

// Every passage kind whose content is spells. A Schedule passage's spells
// are activities, which keep their kind and their passage.
const SPELL_HOLDING_KIND = z.enum([...SPELL_PASSAGE_KIND.options, "schedule"]);
type SpellHoldingKind = z.infer<typeof SPELL_HOLDING_KIND>;

// Every passage kind, including those with their own content and settings.
const PASSAGE_KIND = z.enum([
  ...SPELL_HOLDING_KIND.options,
  "zotero-collection",
  "essay",
]);
type PassageKind = z.infer<typeof PASSAGE_KIND>;

// The settings for a passage that contains spells.
const PASSAGE_SETTINGS = z.object({
  name: PASSAGE_WORD,
  type: SPELL_PASSAGE_KIND,
});

type PassageSettings = z.infer<typeof PASSAGE_SETTINGS>;

const NAMED_PASSAGE_SETTINGS = PASSAGE_SETTINGS.extend({
  type: z.enum([...SPELL_HOLDING_KIND.options, "essay"]),
  wordGoal: ESSAY_WORD_GOAL.optional(),
});
type NamedPassageSettings = z.infer<typeof NAMED_PASSAGE_SETTINGS>;

const STARTING_TASKS_NAME = "Tasks";
const STARTING_DATES_NAME = "Prophecies";

type StartingPassage = PassageSettings & {
  readonly items?: readonly { readonly text: string; readonly day?: string }[];
};

// The passages a new Life starts with, in order.
const LIFE_STARTING_PASSAGES: readonly PassageSettings[] = [
  { name: STARTING_TASKS_NAME, type: "task" },
  { name: "Ideas", type: "plain" },
  { name: STARTING_DATES_NAME, type: "date" },
];

function spellLimit(
  kind: PassageKind,
): typeof SPELL_LINE_MAX | typeof QUICK_NOTE_MAX {
  if (kind === "quick-note") {
    return QUICK_NOTE_MAX;
  }
  return SPELL_LINE_MAX;
}

function spellText(kind: PassageKind): z.ZodType<string> {
  if (kind === "quick-note") {
    return z.string().trim().min(1).max(QUICK_NOTE_MAX);
  }
  return z
    .string()
    .trim()
    .min(1)
    .max(SPELL_LINE_MAX)
    .refine((value) => !LINE_BREAK.test(value), "Use one line.");
}

// Whether a spell already has this text, ignoring case.
function sameText({ text }: { readonly text: string }, entry: string): boolean {
  return text.toLocaleLowerCase() === entry.toLocaleLowerCase();
}

export type {
  NamedPassageSettings,
  PassageId,
  PassageKind,
  SpellHoldingKind,
  SpellPassageKind,
  StartingPassage,
};
export {
  LIFE_STARTING_PASSAGES,
  NAMED_PASSAGE_SETTINGS,
  PASSAGE_ID,
  PASSAGE_KIND,
  PASSAGE_SETTINGS,
  PASSAGE_WORD,
  PASSAGE_WORD_MAX,
  SPELL_HOLDING_KIND,
  SPELL_PASSAGE_KIND,
  STARTING_DATES_NAME,
  STARTING_TASKS_NAME,
  sameText,
  spellLimit,
  spellText,
};
