import { z } from "zod";
import { NOTE_MAX } from "@/constants/features/notes/notes.ts";

const NEWLINE = /\r\n?|[\u2028\u2029]/gu;
const BLANK_LINES = /\n{3,}/gu;
const TRAILING_SPACE = /[ \t]+\n/gu;

interface NoteSaveResult {
  readonly ok: boolean;
  readonly message?: string;
}

// A note has one paragraph per line, with room for a blank line between them.
const TIDY_NOTE = z
  .string()
  .transform((text) =>
    text
      .replace(NEWLINE, "\n")
      .replace(TRAILING_SPACE, "\n")
      .replace(BLANK_LINES, "\n\n")
      .trim(),
  );

const NOTE_TEXT = TIDY_NOTE.pipe(z.string().min(1).max(NOTE_MAX));

export type { NoteSaveResult };
export { NOTE_TEXT, TIDY_NOTE };
