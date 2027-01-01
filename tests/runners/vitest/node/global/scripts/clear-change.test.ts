import { expect, test } from "vitest";
import { chanceOfDifference, isClearChange, median } from "#scripts/web-vitals/clear-change.ts";

const SLOW = [4210, 4224, 4216, 4230, 4208];
const FAST = [912, 908, 916, 920, 904];
const FRAME_MS = 16;

test("the median of an even count is halfway between the middle two", () => {
  expect(median([4, 1, 3, 2])).toBe(2.5);
});

test("two sets of five that don't overlap differ by chance 2 times in 252", () => {
  expect(chanceOfDifference(SLOW, FAST)).toBeCloseTo(2 / 252);
});

test.each([
  ["a faster page", SLOW, FAST, true],
  ["a slower page", FAST, SLOW, true],
  ["one slow run among the fast ones", SLOW, [...FAST.slice(1), 4209], true],
  ["the same results", SLOW, SLOW, false],
  ["a count that never varies", [5, 5, 5, 5, 5], [5, 5, 5, 5, 5], false],
  ["results that overlap", SLOW, [4200, 4226, 4190, 4212, 4240], false],
  ["a change of less than a frame", FAST, FAST.map((value) => value - 15), false],
  ["too few runs", SLOW.slice(2), FAST.slice(2), false],
])("%s", (_, before, after, isClear) => {
  expect(isClearChange(before, after, FRAME_MS)).toBe(isClear);
});
