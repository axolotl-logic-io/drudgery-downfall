import { expect, test } from "vitest";
import { QUICK_ADD_COPY } from "@/copy/features/quick-add/quick-add.ts";

test.for([
  ["missing", "Write something to add. Empty text can’t be saved."],
  ["multiLine", "Keep the task on one line."],
  ["tooLong", "Quick Add takes at most 200 characters. Shorten it."],
] as const)("the problem with %s text", ([problem, text]) => {
  expect(QUICK_ADD_COPY.problem(problem)).toBe(text);
});
