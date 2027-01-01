import { z } from "zod";
import { ESSAY_WORD_GOAL } from "@/domain/features/essays/essay-goal.ts";
import { DAYS_FIELD } from "@/domain/features/schedules/schedule.ts";
import type { SavedAction } from "@/domain/shared/action-result.ts";
import { isWithinLength, LINE_BREAK } from "@/domain/shared/one-line-text.ts";
import type { PASSAGE_FIELDS } from "@/server/features/passages/passage-reads.ts";
import type { Row } from "@/server/shared/db/read-rows.ts";
import {
  LIST_PASSAGE_KINDS,
  type PASSAGE_KINDS,
  PASSAGE_WORD_MAX,
  TASK_LINE_MAX,
} from "@/shared/constants/passages.ts";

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

const LIST_PASSAGE_KIND = z.enum(LIST_PASSAGE_KINDS);
type ListPassageKind = z.infer<typeof LIST_PASSAGE_KIND>;

const CONTENT_OF: Readonly<Record<PassageKind, "list" | "essay" | "zotero">> = {
  habit: "list",
  task: "list",
  tally: "list",
  essay: "essay",
  "zotero-collection": "zotero",
};

type PassageKind = (typeof PASSAGE_KINDS)[number];

type Passage = Row<typeof PASSAGE_FIELDS>;

type ListPassage = Passage & { readonly type: ListPassageKind };

interface PassageNameConflict {
  readonly kind: "name-taken";
  readonly goalName: string;
  readonly passageName: string;
}

interface SavedPassage extends SavedAction {
  /** The new essay to open. */
  readonly passageId?: PassageId;
}

const ESSAY_SETTINGS = z.object({
  name: PASSAGE_WORD,
  wordGoal: ESSAY_WORD_GOAL.optional(),
  days: DAYS_FIELD.optional(),
});
type EssaySettings = z.infer<typeof ESSAY_SETTINGS>;

export type {
  EssaySettings,
  ListPassage,
  ListPassageKind,
  Passage,
  PassageId,
  PassageKind,
  PassageNameConflict,
  SavedPassage,
};
export { CONTENT_OF, ESSAY_SETTINGS, LIST_PASSAGE_KIND, PASSAGE_ID, PASSAGE_WORD, TASK_TEXT };
