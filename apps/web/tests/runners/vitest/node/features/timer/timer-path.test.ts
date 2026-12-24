import { describe, expect, test } from "vitest";
import { LONGEST_MINUTES } from "@/constants/features/timer/timer.ts";
import {
  parseTimerSchedule,
  timerPath,
} from "@/util/features/timer/timer-path.ts";

const T = Date.parse("2026-11-15T09:00:00Z");

describe("a timer link", () => {
  test("names the schedule of its durations and start", () => {
    expect(
      parseTimerSchedule({ work: "25", break: "15", start: String(T) }),
    ).toStrictEqual({ workMinutes: 25, breakMinutes: 15, startMs: T });
    expect(
      parseTimerSchedule({ work: "50", break: "10", start: "0" }),
    ).toStrictEqual({ workMinutes: 50, breakMinutes: 10, startMs: 0 });
    expect(timerPath({ workMinutes: 25, breakMinutes: 15, startMs: T })).toBe(
      `/timer/25/15/${T}`,
    );
  });

  test.for([
    { work: "52", break: "7", workMinutes: 52, breakMinutes: 7 },
    { work: "1", break: "1", workMinutes: 1, breakMinutes: 1 },
    { work: "025", break: "05", workMinutes: 25, breakMinutes: 5 },
    {
      work: String(LONGEST_MINUTES),
      break: String(LONGEST_MINUTES),
      workMinutes: LONGEST_MINUTES,
      breakMinutes: LONGEST_MINUTES,
    },
  ])(
    "names a schedule of any whole minutes, such as work $work and break $break",
    ({ work, break: rest, workMinutes, breakMinutes }) => {
      expect(
        parseTimerSchedule({ work, break: rest, start: String(T) }),
      ).toStrictEqual({ workMinutes, breakMinutes, startMs: T });
    },
  );

  test.for([
    { work: undefined, break: "10", start: "0" },
    { work: "50", break: "10", start: "" },
    { work: "50", break: "10", start: undefined },
    { work: "0", break: "10", start: "0" },
    { work: "-50", break: "10", start: "0" },
    { work: "50", break: "-10", start: "0" },
    { work: "50", break: "0", start: "0" },
    { work: "00", break: "10", start: "0" },
    { work: "2.5", break: "10", start: "0" },
    { work: "ten", break: "10", start: "0" },
    { work: (LONGEST_MINUTES + 1).toString(10), break: "10", start: "0" },
    { work: "50", break: "999999999999999", start: "0" },
    { work: "50", break: "2147483648", start: "0" },
    { work: "50.0", break: "10", start: "0" },
    { work: "NaN", break: "10", start: "0" },
    { work: "Infinity", break: "10", start: "0" },
    { work: "50", break: "10", start: "-1" },
    { work: "50", break: "10", start: "1e12" },
    { work: "50", break: "10", start: "90071992547409910" },
    { work: ["50"], break: "10", start: "0" },
  ])(
    "names no schedule with work $work, break $break and start $start",
    (values) => {
      expect(parseTimerSchedule(values)).toBeUndefined();
    },
  );
});
