import { describe, expect, test } from "vitest";
import { sampleTaskId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { sampleTask } from "#tests/shared/passage-test-kit.ts";
import type { CheckOffDay } from "@/domain/features/passages/item.ts";
import type { HabitRecord } from "@/domain/features/streaks/habit-goal.ts";
import type { HabitAim } from "@/rules/features/schedules/schedule.ts";
import {
  dayMark,
  latestDate,
  recentCheckOffs,
  withMark,
} from "@/rules/features/streaks/streaks.ts";
import { EVERY_DAY } from "@/shared/constants/schedules.ts";

// A Friday.
const TODAY = "2026-11-20";
const WEEKDAYS = [1, 2, 3, 4, 5];
const DAILY: HabitAim = { days: [...EVERY_DAY], aimTimes: 1, cadence: "daily" };
const WEEKLY: HabitAim = { ...DAILY, cadence: "weekly" };

function once(...dates: readonly CheckOffDay["date"][]): readonly CheckOffDay[] {
  return dates.map((date) => ({ date, times: 1 }));
}

function record(values: Partial<HabitRecord> & { readonly aim?: HabitAim }): HabitRecord {
  const { aim = DAILY, ...rest } = values;
  return {
    habit: sampleTask({ id: sampleTaskId(), text: "Stretch", recurring: true, ...aim }),
    since: "2026-01-01",
    days: [],
    ...rest,
  };
}

describe(recentCheckOffs, () => {
  test("keeps whole periods, from the one that the earliest day is in", () => {
    const checkOffs = once("2026-10-31", "2026-11-01", "2026-11-08", "2026-11-09", "2026-11-14");

    expect(recentCheckOffs("daily", checkOffs, TODAY, 7)).toStrictEqual(checkOffs.slice(4));
    expect(recentCheckOffs("weekly", checkOffs, TODAY, 7)).toStrictEqual(checkOffs.slice(3));
    expect(recentCheckOffs("monthly", checkOffs, TODAY, 7)).toStrictEqual(checkOffs.slice(1));
  });
});

describe("the last seven days of a habit", () => {
  test.for([
    { name: "done", date: "2026-11-18", mark: "done" },
    { name: "missed", date: "2026-11-17", mark: "missed" },
    { name: "not one of its days", date: "2026-11-15", mark: "unscheduled" },
    { name: "from before it was added", date: "2026-11-13", mark: "unadded" },
    { name: "done before it was added", date: "2026-11-12", mark: "done" },
    { name: "today, so there is still time", date: TODAY, mark: "pending" },
  ] as const)("show a day that is $name", ({ date, mark }) => {
    const shown = record({
      aim: { ...DAILY, days: WEEKDAYS },
      since: "2026-11-14",
      days: once("2026-11-12", "2026-11-18"),
    });

    expect(dayMark(shown, date, TODAY)).toBe(mark);
  });

  test("a habit starts on its owner's date", () => {
    const evening = new Date(`${TODAY}T03:00:00Z`);

    expect(latestDate([evening], "America/Los_Angeles")).toBe("2026-11-19");
    expect(latestDate([evening, null, new Date("2026-11-01T00:00:00Z")], "UTC")).toBe(TODAY);
  });
});

describe(withMark, () => {
  test("adds one more time to a day each time, and takes back one at a time", () => {
    const first = withMark(record({}), { date: TODAY, done: true }, TODAY);
    const second = withMark(first, { date: TODAY, done: true }, TODAY);

    expect(second.days).toStrictEqual([{ date: TODAY, times: 2 }]);
    expect(second.habit).toMatchObject({ timesToday: 2, timesInPeriod: 2, checkedOff: true });
    expect(withMark(second, { date: TODAY, done: false }, TODAY)).toStrictEqual(first);
    expect(withMark(first, { date: TODAY, done: false }, TODAY).days).toStrictEqual([]);
  });

  test("an earlier day of this week counts for the week, but not for today", () => {
    const marked = withMark(
      record({ aim: { ...WEEKLY, aimTimes: 2 } }),
      { date: "2026-11-16", done: true },
      TODAY,
    );

    expect(marked.habit).toMatchObject({ timesToday: 0, timesInPeriod: 1, checkedOff: false });
  });

  test("a day of an earlier week changes only that day, in order", () => {
    const before = record({ aim: WEEKLY, days: once("2026-11-14") });
    const marked = withMark(before, { date: "2026-11-13", done: true }, TODAY);

    expect(marked.habit).toBe(before.habit);
    expect(marked.days).toStrictEqual(once("2026-11-13", "2026-11-14"));
  });
});
