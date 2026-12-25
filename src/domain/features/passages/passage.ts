import { z } from "zod";
import {
  LIST_PASSAGE_KINDS,
  type PASSAGE_KINDS,
  PASSAGE_WORD_MAX,
  TASK_LINE_MAX,
} from "@/constants/features/passages/passages.ts";
import { ESSAY_WORD_GOAL } from "@/domain/features/essays/essay-goal.ts";
import { isWithinLength, LINE_BREAK } from "@/domain/shared/one-line-text.ts";
import type { PASSAGE_FIELDS } from "@/server/features/passages/passage-reads.ts";
import type { Row } from "@/server/shared/db/read-rows.ts";

// One line of up to max characters, trimmed. An issue's message is a code for
// the copy to word, the first issue being the one to show.
function oneLine(max: number): z.ZodString {
  return z
    .string()
    .trim()
    .min(1, { error: "missing" })
    .refine((text) => !LINE_BREAK.test(text), { error: "multiLine" })
    .refine((text) => isWithinLength(text, max), { error: "tooLong" });
}

const PASSAGE_WORD: z.ZodString = oneLine(PASSAGE_WORD_MAX);
const TASK_TEXT: z.ZodString = oneLine(TASK_LINE_MAX);

const PASSAGE_ID = z.guid().toLowerCase().brand<"PassageId">();
type PassageId = z.infer<typeof PASSAGE_ID>;

// Editable passages give their tasks the passage's kind. Tasks move
// between these kinds, and a passage can change from one to the other.
const LIST_PASSAGE_KIND = z.enum(LIST_PASSAGE_KINDS);
type ListPassageKind = z.infer<typeof LIST_PASSAGE_KIND>;

// What a passage of each kind holds.
const CONTENT_OF: Readonly<Record<PassageKind, "list" | "essay" | "zotero">> = {
  task: "list",
  tally: "list",
  essay: "essay",
  "zotero-collection": "zotero",
};

type PassageKind = (typeof PASSAGE_KINDS)[number];

// One of a grimoire's passages, as the pages, reads and writes share it.
type Passage = Row<typeof PASSAGE_FIELDS>;

// A passage that holds tasks.
type ListPassage = Passage & { readonly type: ListPassageKind };

interface PassageNameConflict {
  readonly kind: "name-taken";
  readonly grimoireName: string;
  readonly passageName: string;
}

// What saving a passage's form answers. A refused form keeps what it was sent
// with, for another try.
type PassageFormResult =
  // A new essay's id, to open it.
  | { readonly kind: "saved"; readonly passageId?: PassageId }
  | {
      readonly kind: "problem";
      readonly draft: Readonly<Record<string, string>>;
      readonly error: string;
    }
  // What is wrong with the name, for its own field.
  | {
      readonly kind: "name-problem";
      readonly draft: Readonly<Record<string, string>>;
      readonly nameProblem: string;
    };

const NAMED_PASSAGE_SETTINGS = z.object({
  name: PASSAGE_WORD,
  type: z.enum([...LIST_PASSAGE_KIND.options, "essay"]),
  wordGoal: ESSAY_WORD_GOAL.optional(),
});
type NamedPassageSettings = z.infer<typeof NAMED_PASSAGE_SETTINGS>;

export type {
  ListPassage,
  ListPassageKind,
  NamedPassageSettings,
  Passage,
  PassageFormResult,
  PassageId,
  PassageKind,
  PassageNameConflict,
};
export {
  CONTENT_OF,
  LIST_PASSAGE_KIND,
  NAMED_PASSAGE_SETTINGS,
  PASSAGE_ID,
  PASSAGE_WORD,
  TASK_TEXT,
};
