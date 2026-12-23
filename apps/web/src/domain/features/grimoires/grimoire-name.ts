// The rule for a grimoire's name, shared by the New grimoire form and
// Grimoire settings: trimmed, on one line without control characters, at least
// one character and at most GRIMOIRE_NAME_MAX_LENGTH. Lengths are counted in
// UTF-16 code units, as an input's maxLength counts, so the browser and the
// server agree; an emoji takes 2 or more. A GrimoireName has passed it, so
// only a checked name starts or renames a grimoire. An issue's message is a
// code that GRIMOIRES_COPY.nameProblem words, the first issue being the one to
// show.
import { z } from "zod";
import { GRIMOIRE_NAME_MAX_LENGTH } from "@/constants/features/grimoires/grimoires.ts";

// C0 and C1 control characters (including CR, LF and tab) and Unicode's line
// and paragraph separators.
const CONTROL_OR_LINE_BREAK = /[\p{Cc}\u2028\u2029]/u;

const GRIMOIRE_NAME = z
  .string()
  .trim()
  .min(1, { error: "missing" })
  .refine((name) => !CONTROL_OR_LINE_BREAK.test(name), { error: "multiLine" })
  // zod's own max counts code points, so length is checked here instead.
  .refine((name) => name.length <= GRIMOIRE_NAME_MAX_LENGTH, {
    error: "tooLong",
  })
  .brand<"GrimoireName">();

type GrimoireName = z.infer<typeof GRIMOIRE_NAME>;

export type { GrimoireName };
export { GRIMOIRE_NAME };
