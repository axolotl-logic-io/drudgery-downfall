import { describe, expect, test } from "vitest";
import { LONGEST_MINUTES } from "@/constants/features/timer/timer.ts";
import { SCHEDULE } from "@/domain/features/timer/schedule.ts";
import { timerPath } from "@/util/features/timer/timer-path.ts";

const T = Date.parse("2026-11-15T09:00:00Z");

describe("a timer's schedule", () => {
  test("has a key of its durations and start", () => {
    expect(timerPath({ workMinutes: 25, breakMinutes: 15, startMs: T })).toBe(
      `/timer/25/15/${T}`,
    );
  });

  test.for([
    { workMinutes: 25, breakMinutes: 15, startMs: T },
    { workMinutes: 50, breakMinutes: 10, startMs: 0 },
    { workMinutes: 52, breakMinutes: 7, startMs: T },
    { workMinutes: 1, breakMinutes: 1, startMs: T },
    {
      workMinutes: LONGEST_MINUTES,
      breakMinutes: LONGEST_MINUTES,
      startMs: T,
    },
  ])(
    "can have work $workMinutes, break $breakMinutes and start $startMs",
    (schedule) => {
      expect(SCHEDULE.parse(schedule)).toStrictEqual(schedule);
    },
  );

  test.for([
    { workMinutes: undefined, breakMinutes: 10, startMs: 0 },
    { workMinutes: 50, breakMinutes: 10, startMs: undefined },
    { workMinutes: 0, breakMinutes: 10, startMs: 0 },
    { workMinutes: -50, breakMinutes: 10, startMs: 0 },
    { workMinutes: 50, breakMinutes: -10, startMs: 0 },
    { workMinutes: 50, breakMinutes: 0, startMs: 0 },
    { workMinutes: 2.5, breakMinutes: 10, startMs: 0 },
    { workMinutes: "ten", breakMinutes: 10, startMs: 0 },
    { workMinutes: LONGEST_MINUTES + 1, breakMinutes: 10, startMs: 0 },
    { workMinutes: 50, breakMinutes: LONGEST_MINUTES + 1, startMs: 0 },
    { workMinutes: Number.NaN, breakMinutes: 10, startMs: 0 },
    { workMinutes: Number.POSITIVE_INFINITY, breakMinutes: 10, startMs: 0 },
    { workMinutes: 50, breakMinutes: 10, startMs: -1 },
    { workMinutes: 50, breakMinutes: 10, startMs: Number.MAX_VALUE },
  ])(
    "can't have work $workMinutes, break $breakMinutes and start $startMs",
    (values) => {
      expect(SCHEDULE.safeParse(values).success).toBe(false);
    },
  );
});
