import { describe, expect, test } from "vitest";
import { LONGEST_MINUTES } from "@/constants/features/timer/timer.ts";
import { MS_PER_MINUTE, MS_PER_SECOND } from "@/constants/shared/time.ts";
import type { TimerSchedule } from "@/domain/features/timer/schedule.ts";
import {
  msUntilNextSecond,
  sprintStartMs,
  timerPhaseAt,
} from "@/util/features/timer/schedule.ts";

const T = Date.parse("2026-11-15T09:00:00Z");
const WORK = 50;
const BREAK = 10;
const CYCLE: number = WORK + BREAK;
const FIFTY_TEN: TimerSchedule = {
  workMinutes: WORK,
  breakMinutes: BREAK,
  startMs: T,
};
// Minutes into a period, for a phase seen partway through.
const PARTWAY = 5;
// Three years of 60-minute cycles.
const CYCLES_IN_THREE_YEARS = 26_280;
const QUARTER_SECOND_MS = 250;
const HALF_MINUTE_MS = 30_000;

// The schedule's phase the given minutes after its start.
function at(
  minutes: number,
  schedule = FIFTY_TEN,
): ReturnType<typeof timerPhaseAt> {
  return timerPhaseAt(schedule, schedule.startMs + minutes * MS_PER_MINUTE);
}

describe("a timer's phase", () => {
  test("starts with the whole work period", () => {
    expect(at(0)).toStrictEqual({
      kind: "work",
      startMs: T,
      remainingMs: WORK * MS_PER_MINUTE,
      elapsedFraction: 0,
    });
  });

  test("enters a full break at exactly the end of work", () => {
    expect(at(WORK)).toStrictEqual({
      kind: "break",
      startMs: T + WORK * MS_PER_MINUTE,
      remainingMs: BREAK * MS_PER_MINUTE,
      elapsedFraction: 0,
    });
    expect(timerPhaseAt(FIFTY_TEN, T + WORK * MS_PER_MINUTE - 1)).toMatchObject(
      { kind: "work", remainingMs: 1 },
    );
  });

  test("enters a full work period at exactly the end of each cycle", () => {
    expect(at(CYCLE)).toStrictEqual({
      kind: "work",
      startMs: T + CYCLE * MS_PER_MINUTE,
      remainingMs: WORK * MS_PER_MINUTE,
      elapsedFraction: 0,
    });
    expect(at(CYCLE * BREAK)).toMatchObject({
      kind: "work",
      elapsedFraction: 0,
    });
  });

  test("is where the schedule is after missed periods, however many", () => {
    expect(at(2 * CYCLE + PARTWAY)).toMatchObject({
      kind: "work",
      remainingMs: (WORK - PARTWAY) * MS_PER_MINUTE,
    });
    expect(at(CYCLES_IN_THREE_YEARS * CYCLE + WORK + PARTWAY)).toMatchObject({
      kind: "break",
      remainingMs: (BREAK - PARTWAY) * MS_PER_MINUTE,
      elapsedFraction: PARTWAY / BREAK,
    });
  });

  test("of the global timer is aligned to the epoch for its durations", () => {
    const global = { workMinutes: 25, breakMinutes: 15, startMs: 0 } as const;
    const globalCycle = global.workMinutes + global.breakMinutes;

    expect(at(global.workMinutes + PARTWAY, global)).toMatchObject({
      kind: "break",
      remainingMs: (global.breakMinutes - PARTWAY) * MS_PER_MINUTE,
    });
    expect(
      at(globalCycle + global.workMinutes + PARTWAY, global),
    ).toMatchObject({
      kind: "break",
      startMs: (globalCycle + global.workMinutes) * MS_PER_MINUTE,
      remainingMs: (global.breakMinutes - PARTWAY) * MS_PER_MINUTE,
    });
  });

  test("counts a start a little ahead of the clock as now, and one further ahead as not started", () => {
    expect(timerPhaseAt(FIFTY_TEN, T - HALF_MINUTE_MS)).toStrictEqual(at(0));
    expect(timerPhaseAt(FIFTY_TEN, T - 2 * MS_PER_MINUTE)).toStrictEqual({
      kind: "not-started",
    });
  });

  test("next shows a new second when its remaining time crosses one", () => {
    const startMs = T + QUARTER_SECOND_MS;
    const schedule = { ...FIFTY_TEN, startMs };

    expect(msUntilNextSecond(schedule, T)).toBe(MS_PER_SECOND);
    expect(msUntilNextSecond(schedule, startMs)).toBe(MS_PER_SECOND);
    expect(msUntilNextSecond(schedule, startMs + QUARTER_SECOND_MS)).toBe(
      MS_PER_SECOND - QUARTER_SECOND_MS,
    );
  });

  test("is exact for the longest lengths", () => {
    const longest: TimerSchedule = {
      workMinutes: LONGEST_MINUTES,
      breakMinutes: LONGEST_MINUTES,
      startMs: 0,
    };
    const workMs = LONGEST_MINUTES * MS_PER_MINUTE;

    expect(timerPhaseAt(longest, workMs)).toStrictEqual({
      kind: "break",
      startMs: workMs,
      remainingMs: workMs,
      elapsedFraction: 0,
    });
  });
});

describe("a timer's period start", () => {
  test("finds the current period and sprint across cycle boundaries", () => {
    const workStart = T + 2 * CYCLE * MS_PER_MINUTE;
    const breakStart = workStart + WORK * MS_PER_MINUTE;

    expect(
      timerPhaseAt(FIFTY_TEN, workStart + PARTWAY * MS_PER_MINUTE),
    ).toMatchObject({ startMs: workStart });
    expect(timerPhaseAt(FIFTY_TEN, breakStart)).toMatchObject({
      startMs: breakStart,
    });
    expect(sprintStartMs(FIFTY_TEN, breakStart)).toBe(workStart);
  });

  test("does not count a sprint during the clock skew allowance", () => {
    expect(sprintStartMs(FIFTY_TEN, T - HALF_MINUTE_MS)).toBeUndefined();
  });
});
