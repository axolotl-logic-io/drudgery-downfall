// The rule for a grimoire's name, shared by the New grimoire form and
// Grimoire settings: trimmed, on one line without control characters, at least
// one character and at most GRIMOIRE_NAME_MAX_LENGTH. Lengths are counted in
// UTF-16 code units, as an input's maxLength counts, so the browser and the
// server agree; an emoji takes 2 or more. A GrimoireName has passed it, so
// only a checked name starts or renames a grimoire.

import { z } from "zod";

// Long enough for any name a user would call a grimoire, short enough that
// a name can't carry a message of its own in the site's emails.
const GRIMOIRE_NAME_MAX_LENGTH = 80;

// C0 and C1 control characters (including CR, LF and tab) and Unicode's line
// and paragraph separators.
const CONTROL_OR_LINE_BREAK = /[\p{Cc}\u2028\u2029]/u;

const GRIMOIRE_NAME = z
  .string()
  .trim()
  .min(1, { error: "A grimoire needs a name." })
  .refine((name) => !CONTROL_OR_LINE_BREAK.test(name))
  .check((context) => {
    // zod's own max counts code points, so it is checked here instead.
    if (context.value.length > GRIMOIRE_NAME_MAX_LENGTH) {
      context.issues.push({
        code: "too_big",
        origin: "string",
        maximum: GRIMOIRE_NAME_MAX_LENGTH,
        inclusive: true,
        input: context.value,
        message: `A grimoire name has at most ${GRIMOIRE_NAME_MAX_LENGTH} characters. Choose a shorter one.`,
      });
    }
  })
  .brand<"GrimoireName">();

type GrimoireName = z.infer<typeof GRIMOIRE_NAME>;

type GrimoireNameProblem = "missing" | "multiLine" | "tooLong";

// The text as a grimoire's name, or why it can't be one: it is empty or only
// spaces, holds a line break or control character, or is longer than
// GRIMOIRE_NAME_MAX_LENGTH once trimmed.
type GrimoireNameCheck =
  | { readonly kind: "named"; readonly name: GrimoireName }
  | { readonly kind: GrimoireNameProblem };

function checkGrimoireName(text: string): GrimoireNameCheck {
  const parsed = GRIMOIRE_NAME.safeParse(text);
  if (parsed.success) {
    return { kind: "named", name: parsed.data };
  }
  if (parsed.error.issues.some(({ code }) => code === "custom")) {
    return { kind: "multiLine" };
  }
  if (parsed.error.issues.some(({ code }) => code === "too_big")) {
    return { kind: "tooLong" };
  }
  return { kind: "missing" };
}

export type { GrimoireName, GrimoireNameProblem };
export { checkGrimoireName, GRIMOIRE_NAME, GRIMOIRE_NAME_MAX_LENGTH };
