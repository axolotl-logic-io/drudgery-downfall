import { z } from "zod";
import type {
  ActionProblem,
  SavedAction,
} from "@/domain/shared/action-result.ts";
import type { ESSAY_NOTE_FIELDS } from "@/server/features/essays/essay-content-reads.ts";
import type { Row } from "@/server/shared/db/read-rows.ts";

// A note kept on an essay, as the essay's page shows it.
type EssayNote = Row<typeof ESSAY_NOTE_FIELDS>;

// A removed note as the browser holds it for Undo, since the database keeps
// no copy. createdAt is Postgres's own text, which has the microseconds that
// a Date drops, so a restored note returns to its place in the list. The
// signature shows that the server wrote the rest
// (src/server/features/essays/removed-note.ts).
const REMOVED_NOTE = z.object({
  id: z.guid().toLowerCase(),
  text: z.string(),
  createdAt: z.string(),
  signature: z.string(),
});
type RemovedNote = Readonly<z.infer<typeof REMOVED_NOTE>>;

// What a saved change to a note answers: undo, after a removal.
interface SavedNote extends SavedAction {
  readonly undo?: RemovedNote;
}

// Why a change to a note did not save: latest, the note's text now, when it
// changed after the user opened it.
interface NoteProblem extends ActionProblem {
  readonly latest?: string;
}

type NoteAnswer = SavedNote | NoteProblem;

export type { EssayNote, NoteAnswer, RemovedNote };
export { REMOVED_NOTE };
