import { expect, test } from "vitest";
import { CADENCE_COPY } from "@/copy/features/streaks/cadence.ts";

test.for([
  [undefined, "One-off"],
  ["daily", "Daily"],
  ["weekly", "Weekly"],
  ["monthly", "Monthly"],
] as const)("the cadence choice for %s", ([cadence, text]) => {
  expect(CADENCE_COPY.choice(cadence)).toBe(text);
});
