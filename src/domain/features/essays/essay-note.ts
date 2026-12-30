import { z } from "zod";
import type { ActionProblem, SavedAction } from "@/domain/shared/action-result.ts";
import type { ESSAY_NOTE_FIELDS } from "@/server/features/essays/essay-content-reads.ts";
import type { Row } from "@/server/shared/db/read-rows.ts";

type EssayNote = Row<typeof ESSAY_NOTE_FIELDS>;

// createdAt is Postgres's own text, which has the microseconds that a Date
// drops.
const REMOVED_NOTE = z.object({
  id: z.guid().toLowerCase(),
  text: z.string(),
  createdAt: z.string(),
  signature: z.string(),
});
type RemovedNote = Readonly<z.infer<typeof REMOVED_NOTE>>;

interface SavedNote extends SavedAction {
  readonly undo?: RemovedNote;
}

interface NoteProblem extends ActionProblem {
  readonly latest?: string;
}

type NoteAnswer = SavedNote | NoteProblem;

export type { EssayNote, NoteAnswer, RemovedNote, SavedNote };
export { REMOVED_NOTE };
