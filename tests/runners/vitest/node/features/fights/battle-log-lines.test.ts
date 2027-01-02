import { expect, test } from "vitest";
import { FIGHTER_ID } from "@/domain/features/skirmishes/skirmish.ts";
import { linesSince, recentSince } from "@/rules/features/skirmishes/battle-log.ts";
import { MS_PER_MINUTE, MS_PER_SECOND } from "@/shared/constants/time.ts";
import type { BattleLogLine } from "@/shared/features/skirmishes/skirmish-view.ts";

const START = Date.parse("2026-12-01T08:00:20Z");
const FIGHTER = { id: FIGHTER_ID.parse("33333333-3333-4333-8333-333333333331"), name: "Marlow" };
const LAST_LINES = 50;

/** A line for each half minute. */
function logOf(length: number): readonly BattleLogLine[] {
  return Array.from({ length }, (_, index) => ({
    kind: "joined",
    at: START + (index * MS_PER_MINUTE) / 2,
    fighter: FIGHTER,
  }));
}

test("someone without the log gets its last lines", () => {
  const log = logOf(80);

  expect(linesSince(log)).toStrictEqual(log.slice(-LAST_LINES));
  expect(linesSince(logOf(3))).toStrictEqual(logOf(3));
});

test("someone with the whole log asks again for about as many, from the start of a minute", () => {
  const log = logOf(80);
  const since = recentSince(log);

  expect(since % MS_PER_MINUTE).toBe(0);
  expect(linesSince(log, since).length - LAST_LINES).toBeOneOf([0, 1]);
  expect(START - since).toBeLessThan(0);
});

test("someone with a short log asks for all of it again", () => {
  expect(recentSince(logOf(LAST_LINES - 1))).toBe(0);
  expect(recentSince([])).toBe(0);
});

test("lines at the moment itself are included", () => {
  const log = logOf(3);

  expect(linesSince(log, START + 30 * MS_PER_SECOND)).toStrictEqual(log.slice(1));
});
