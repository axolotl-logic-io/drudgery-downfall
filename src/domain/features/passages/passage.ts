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

// A passage's name, trimmed. An issue's message is a code that
// PASSAGES_COPY.nameProblem words, the first issue being the one to show.
const PASSAGE_WORD = z
  .string()
  .trim()
  .min(1, { error: "missing" })
  .refine((name) => !LINE_BREAK.test(name), { error: "multiLine" })
  .refine((name) => isWithinLength(name, PASSAGE_WORD_MAX), {
    error: "tooLong",
  });
const PASSAGE_ID = z.guid().toLowerCase().brand<"PassageId">();
type PassageId = z.infer<typeof PASSAGE_ID>;

// Editable passages give their tasks the passage's kind. Tasks move
// between these kinds, and a passage can change from one to the other.
const LIST_PASSAGE_KIND = z.enum(LIST_PASSAGE_KINDS);
type ListPassageKind = z.infer<typeof LIST_PASSAGE_KIND>;

type PassageKind = (typeof PASSAGE_KINDS)[number];

// One of a grimoire's passages, as the pages, reads and writes share it.
type Passage = Row<typeof PASSAGE_FIELDS>;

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

// A task's text: one line of up to TASK_LINE_MAX characters, trimmed.
const TASK_TEXT = z
  .string()
  .trim()
  .min(1)
  .refine(
    (text) => !LINE_BREAK.test(text) && isWithinLength(text, TASK_LINE_MAX),
  );

export type {
  ListPassageKind,
  NamedPassageSettings,
  Passage,
  PassageId,
  PassageKind,
  PassageNameConflict,
  PassageSettings,
};
export {
  LIST_PASSAGE_KIND,
  NAMED_PASSAGE_SETTINGS,
  PASSAGE_ID,
  PASSAGE_WORD,
  TASK_TEXT,
};
