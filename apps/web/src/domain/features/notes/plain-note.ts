import { z } from "zod";
import { NOTE_MAX } from "@/constants/features/notes/notes.ts";
import { tidyNote } from "@/shared/text/notes/plain-note.ts";

interface NoteSaveResult {
  readonly ok: boolean;
  readonly message?: string;
}

const NOTE_TEXT = z
  .string()
  .transform(tidyNote)
  .pipe(z.string().min(1).max(NOTE_MAX));

export type { NoteSaveResult };
export { NOTE_TEXT };
