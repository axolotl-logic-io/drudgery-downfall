import { expect, test } from "vitest";
import { GRIMOIRE_NAME_MAX } from "@/constants/features/grimoires/grimoires.ts";
import { GRIMOIRE_NAME } from "@/domain/features/grimoires/grimoire-name.ts";

const AT_LIMIT = "f".repeat(GRIMOIRE_NAME_MAX);
// An emoji counts as two UTF-16 code units, as in the name field.
const EMOJI_AT_LIMIT = "🦊".repeat(GRIMOIRE_NAME_MAX / 2);

// The problem to show for a name that is refused.
function problemOf(value: string): string | undefined {
  return GRIMOIRE_NAME.safeParse(value).error?.issues[0]?.message;
}

test.for([
  ["Fox den", "Fox den"],
  ["  Fox den  ", "Fox den"],
  [`  ${AT_LIMIT}  `, AT_LIMIT],
  [EMOJI_AT_LIMIT, EMOJI_AT_LIMIT],
] as const)("%j is the grimoire name %j", ([value, name]) => {
  expect(GRIMOIRE_NAME.parse(value)).toBe(name);
});

test.for(["\n", "\r", "\t", "\u0085", "\u2028", "\u2029"])(
  "a grimoire name broken by %j is refused",
  (lineBreak) => {
    expect(problemOf(`Fox${lineBreak}den`)).toBe("multiLine");
  },
);

test.for([
  ["", "missing"],
  ["   ", "missing"],
  [`${AT_LIMIT}\nf`, "multiLine"],
  [`${AT_LIMIT}f`, "tooLong"],
  [`${EMOJI_AT_LIMIT}f`, "tooLong"],
] as const)("%j is no grimoire name: %s", ([value, problem]) => {
  expect(problemOf(value)).toBe(problem);
});
