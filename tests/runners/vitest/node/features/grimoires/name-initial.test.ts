import { expect, test } from "vitest";
import { nameInitial } from "@/client/shared/features/grimoires/name-initial.ts";

const WITH_SEPARATE_ACCENT = "e\u0301tude";

test.for([
  ["Thesis", "T"],
  ["  thesis", "T"],
  ["🦊 Fox den", "🦊"],
  ["👩‍🔬 Lab", "👩‍🔬"],
  [WITH_SEPARATE_ACCENT, "E\u0301"],
  ["", ""],
] as const)("the seal of %j shows %j", ([name, initial]) => {
  expect(nameInitial(name)).toBe(initial);
});
