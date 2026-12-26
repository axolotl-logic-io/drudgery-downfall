import { z } from "zod";
import { FEEDBACK_MAX } from "@/shared/constants/feedback.ts";

// Postgres refuses a NUL character and half of a surrogate pair.
const FEEDBACK_TEXT = z
  .string()
  .transform((text) => text.replaceAll("\0", "").toWellFormed().trim())
  .pipe(z.string().min(1).max(FEEDBACK_MAX));

export { FEEDBACK_TEXT };
