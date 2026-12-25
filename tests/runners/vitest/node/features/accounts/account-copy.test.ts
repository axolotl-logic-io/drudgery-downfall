import { expect, test } from "vitest";
import { nameProblem } from "@/copy/features/accounts/account.ts";

test.for([
  [{ kind: "valid", name: "Rowan" }, undefined],
  [{ kind: "cleared" }, "Enter your name."],
  [
    { kind: "refused", problem: "multi-line" },
    "A name is one line. Take out the line break.",
  ],
  [
    { kind: "refused", problem: "too-long" },
    "A name is at most 60 characters.",
  ],
] as const)("the problem of a name that is %j", ([check, text]) => {
  expect(nameProblem(check)).toBe(text);
});
