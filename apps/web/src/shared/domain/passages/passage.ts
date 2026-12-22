import { z } from "zod";
import { ESSAY_WORD_GOAL } from "@/shared/domain/essays/essay-goal.ts";

const PASSAGE_WORD_MAX = 80;
const TASK_LINE_MAX = 200;
const LINE_BREAK = /[\r\n\u2028\u2029]/u;
const PASSAGE_WORD = z
  .string()
  .trim()
  .min(1)
  .max(PASSAGE_WORD_MAX)
  .refine((value) => !LINE_BREAK.test(value), "Use one line.");
const PASSAGE_ID = z.guid().toLowerCase().brand<"PassageId">();
type PassageId = z.infer<typeof PASSAGE_ID>;

// Editable passages give their tasks the passage's kind. Tasks move
// between these kinds, and a passage can change from one to the other.
const LIST_PASSAGE_KIND = z.enum(["task", "tally"]);
type ListPassageKind = z.infer<typeof LIST_PASSAGE_KIND>;

// Every passage kind, including those with their own content and settings.
// A Zotero List passage is stored as "zotero-collection".
const PASSAGE_KIND = z.enum([
  ...LIST_PASSAGE_KIND.options,
  "zotero-collection",
  "essay",
]);
type PassageKind = z.infer<typeof PASSAGE_KIND>;

// One of a quest's lists, as the pages, views and stores share it.
interface Passage {
  readonly id: PassageId;
  readonly name: string;
  readonly type: PassageKind;
  readonly position: number;
  readonly version: number;
}

interface PassageNameConflict {
  readonly kind: "name-taken";
  readonly grimoireName: string;
  readonly passageName: string;
}

// The settings for a passage that contains tasks.
const PASSAGE_SETTINGS = z.object({
  name: PASSAGE_WORD,
  type: LIST_PASSAGE_KIND,
});

type PassageSettings = z.infer<typeof PASSAGE_SETTINGS>;

const NAMED_PASSAGE_SETTINGS = PASSAGE_SETTINGS.extend({
  type: z.enum([...LIST_PASSAGE_KIND.options, "essay"]),
  wordGoal: ESSAY_WORD_GOAL.optional(),
});
type NamedPassageSettings = z.infer<typeof NAMED_PASSAGE_SETTINGS>;

const STARTING_TASKS_NAME = "Tasks";
// The name older Lives gave that passage, which stays in their data.
const LEGACY_LIFE_TASKS_NAME = "Spells";

type StartingPassage = PassageSettings & {
  readonly items?: readonly { readonly text: string }[];
};

// The passages a new Life starts with, in order.
const LIFE_STARTING_PASSAGES: readonly PassageSettings[] = [
  { name: STARTING_TASKS_NAME, type: "task" },
];

// A task's text: one line of up to TASK_LINE_MAX characters, trimmed.
const TASK_TEXT = z
  .string()
  .trim()
  .min(1)
  .max(TASK_LINE_MAX)
  .refine((value) => !LINE_BREAK.test(value), "Use one line.");

// Whether a task already has this text, ignoring case.
function sameText({ text }: { readonly text: string }, entry: string): boolean {
  return text.toLocaleLowerCase() === entry.toLocaleLowerCase();
}

export type {
  ListPassageKind,
  NamedPassageSettings,
  Passage,
  PassageId,
  PassageKind,
  PassageNameConflict,
  StartingPassage,
};
export {
  LEGACY_LIFE_TASKS_NAME,
  LIFE_STARTING_PASSAGES,
  LIST_PASSAGE_KIND,
  NAMED_PASSAGE_SETTINGS,
  PASSAGE_ID,
  PASSAGE_KIND,
  PASSAGE_WORD,
  PASSAGE_WORD_MAX,
  STARTING_TASKS_NAME,
  sameText,
  TASK_LINE_MAX,
  TASK_TEXT,
};
