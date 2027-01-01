import { expect, test } from "vitest";
import { GOAL_NAME } from "@/domain/features/goals/goal-name.ts";
import { GOAL_NAME_MAX } from "@/shared/constants/goals.ts";

const AT_LIMIT = "f".repeat(GOAL_NAME_MAX);
const EMOJI_AT_LIMIT = "🦊".repeat(GOAL_NAME_MAX / 2);

function problemOf(value: string): string | undefined {
  return GOAL_NAME.safeParse(value).error?.issues[0]?.message;
}

test.for([
  ["Fox den", "Fox den"],
  ["  Fox den  ", "Fox den"],
  [`  ${AT_LIMIT}  `, AT_LIMIT],
  [EMOJI_AT_LIMIT, EMOJI_AT_LIMIT],
] as const)("%j is the goal name %j", ([value, name]) => {
  expect(GOAL_NAME.parse(value)).toBe(name);
});

test.for(["\n", "\r", "\t", "\u0085", "\u2028", "\u2029"])(
  "a goal name broken by %j is refused",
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
] as const)("%j is no goal name: %s", ([value, problem]) => {
  expect(problemOf(value)).toBe(problem);
});
