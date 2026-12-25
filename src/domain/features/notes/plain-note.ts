import { z } from "zod";
import { NOTE_MAX } from "@/constants/features/notes/notes.ts";
import { isWithinLength } from "@/domain/shared/one-line-text.ts";

const NEWLINE = /\r\n?|[\u2028\u2029]/gu;
const BLANK_LINES = /\n{3,}/gu;
const TRAILING_SPACE = /[ \t]+\n/gu;

const TIDY_NOTE = z
  .string()
  .transform((text) =>
    text
      .replace(NEWLINE, "\n")
      .replace(TRAILING_SPACE, "\n")
      .replace(BLANK_LINES, "\n\n")
      .trim(),
  );

const NOTE_TEXT = TIDY_NOTE.refine((text) => isWithinLength(text, NOTE_MAX));

export { NOTE_TEXT };
