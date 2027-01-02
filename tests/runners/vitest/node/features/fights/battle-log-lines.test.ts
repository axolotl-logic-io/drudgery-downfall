import { describe, expect, test } from "vitest";
import { FIGHTER_ID } from "@/domain/features/skirmishes/skirmish.ts";
import { linesSince, recentSince, roundOfLine } from "@/rules/features/skirmishes/battle-log.ts";
import { SKIRMISH_DURATIONS } from "@/shared/constants/skirmishes.ts";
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

describe("the round of a line in a live fight", () => {
  const schedule = { ...SKIRMISH_DURATIONS, startMs: START };
  const roundMs =
    (SKIRMISH_DURATIONS.workMinutes + SKIRMISH_DURATIONS.breakMinutes) * MS_PER_MINUTE;
  const secondEnds = START + 2 * roundMs;

  test("is the one that it happened in", () => {
    expect(roundOfLine({ kind: "began", at: START }, schedule, 3)).toBe(1);
    expect(roundOfLine({ kind: "joined", at: secondEnds - 1, fighter: FIGHTER }, schedule, 3)).toBe(
      2,
    );
    expect(roundOfLine({ kind: "joined", at: secondEnds, fighter: FIGHTER }, schedule, 3)).toBe(3);
  });

  test("is the one that an attack ends", () => {
    expect(roundOfLine({ kind: "attack", round: 2, died: [], at: secondEnds }, schedule, 3)).toBe(
      2,
    );
  });

  test("is the last one when the fight ends with it", () => {
    expect(roundOfLine({ kind: "idle", at: secondEnds }, schedule, 2)).toBe(2);
  });
});
