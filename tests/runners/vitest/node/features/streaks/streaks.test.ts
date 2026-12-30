import { describe, expect, test } from "vitest";
import { sampleTrackedTask } from "#tests/runners/vitest/shared/tracked-task-test-kit.ts";
import type {
  Cadence,
  TaskHistory,
  TrackedTask,
} from "@/domain/features/streaks/streaks.ts";
import {
  markRows,
  sharedPeriods,
  streakLengths,
  withMark,
} from "@/rules/features/streaks/streaks.ts";
import { MS_PER_DAY } from "@/shared/constants/time.ts";

const TODAY = "2026-11-20";
const STRETCH = 1;
const SKETCH = 2;
const WEEK = 7;
const LONG_STREAK = 44;

function history(
  checkOffs: Readonly<Record<number, readonly string[]>>,
  earlierStreak = 0,
): TaskHistory {
  return {
    today: TODAY,
    timeZone: "UTC",
    checkOffs: Object.entries(checkOffs).map(([number, dates]) => ({
      number: Number(number),
      dates,
      earlierStreak,
    })),
  };
}

function tracked(
  number: number,
  isDone: boolean,
  createdAt = new Date("2026-01-01T00:00:00Z"),
  cadence: Cadence = "daily",
): TrackedTask {
  return sampleTrackedTask({
    number,
    text: `Task ${number}`,
    cadence,
    done: isDone,
    createdAt,
  });
}

const ADDED = new Date("2026-01-01T00:00:00Z");

function madeRecurring(date: string, cadence?: Cadence): TrackedTask {
  const recurringSince = new Date(`${date}T09:00:00Z`);
  return { ...tracked(STRETCH, false, ADDED, cadence), recurringSince };
}

function daysBefore(count: number): string[] {
  return Array.from({ length: count }, (_, index) => {
    const moment =
      Date.parse(`${TODAY}T00:00:00Z`) - (count - index) * MS_PER_DAY;
    return new Date(moment).toISOString().slice(0, 10);
  });
}

describe(streakLengths, () => {
  test("counts the days up to yesterday until today's check-off, then today too", () => {
    const checkOffs = history({
      [STRETCH]: ["2026-11-16", "2026-11-17", "2026-11-18", "2026-11-19"],
    });

    expect(
      streakLengths(checkOffs, [tracked(STRETCH, false)]).get(STRETCH),
    ).toBe(4);
    expect(
      streakLengths(checkOffs, [tracked(STRETCH, true)]).get(STRETCH),
    ).toBe(5);
  });

  test("a day missed yesterday ends the streak", () => {
    const checkOffs = history({ [STRETCH]: daysBefore(2).slice(0, 1) });

    expect(
      streakLengths(checkOffs, [tracked(STRETCH, false)]).get(STRETCH),
    ).toBe(0);
  });

  test("each task keeps its own streak", () => {
    const lengths = streakLengths(
      history({ [STRETCH]: daysBefore(2), [SKETCH]: daysBefore(1) }),
      [tracked(STRETCH, true), tracked(SKETCH, false)],
    );

    expect(lengths.get(STRETCH)).toBe(3);
    expect(lengths.get(SKETCH)).toBe(1);
  });

  test("a streak that reaches past the table adds the periods before it", () => {
    const shown = daysBefore(WEEK - 1);
    const tasks = [tracked(STRETCH, true)];
    const before = history({ [STRETCH]: shown }, LONG_STREAK);

    expect(streakLengths(before, tasks).get(STRETCH)).toBe(LONG_STREAK + WEEK);

    const [date = ""] = shown;
    const missed = withMark(before, tasks, {
      number: STRETCH,
      date,
      done: false,
    });

    expect(streakLengths(missed.history, tasks).get(STRETCH)).toBe(WEEK - 1);

    const joined = withMark(missed.history, tasks, {
      number: STRETCH,
      date,
      done: true,
    });

    expect(streakLengths(joined.history, tasks).get(STRETCH)).toBe(
      LONG_STREAK + WEEK,
    );
  });

  test("a weekly task counts weeks, with any day of each week", () => {
    const checkOffs = history({
      [STRETCH]: ["2026-10-25", "2026-11-02", "2026-11-15"],
    });

    expect(
      streakLengths(checkOffs, [tracked(STRETCH, false, ADDED, "weekly")]).get(
        STRETCH,
      ),
    ).toBe(2);
    expect(
      streakLengths(checkOffs, [tracked(STRETCH, true, ADDED, "weekly")]).get(
        STRETCH,
      ),
    ).toBe(3);
  });

  test("a monthly task counts months, and a month without a check-off ends it", () => {
    const checkOffs = history({
      [STRETCH]: ["2026-07-30", "2026-09-02", "2026-10-31"],
    });

    expect(
      streakLengths(checkOffs, [tracked(STRETCH, true, ADDED, "monthly")]).get(
        STRETCH,
      ),
    ).toBe(3);
  });
});

describe("the table of streaks on Home", () => {
  test("several grimoires share the dates up to the newest of their todays", () => {
    expect(sharedPeriods([], "daily", WEEK)).toStrictEqual([]);
    expect(sharedPeriods(["2026-11-19", TODAY], "daily", WEEK)).toStrictEqual([
      ...daysBefore(WEEK - 1),
      TODAY,
    ]);
  });

  test("weeks and months are shared up to the newest of the todays", () => {
    expect(
      sharedPeriods(["2026-11-22", "2026-11-23"], "weekly", 2),
    ).toStrictEqual(["2026-11-16", "2026-11-23"]);
    expect(sharedPeriods([TODAY], "monthly", 2)).toStrictEqual([
      "2026-10-01",
      "2026-11-01",
    ]);
  });

  test("marks each date done, missed, pending today, or not done before the task was added", () => {
    const [d1, d2, d3] = ["2026-11-17", "2026-11-18", "2026-11-19"];
    const rows = markRows(
      history({ [STRETCH]: [d1, d3], [SKETCH]: [d1, d3] }),
      [
        tracked(STRETCH, false, new Date(`${d1}T09:00:00Z`)),
        tracked(SKETCH, true, new Date(`${d3}T09:00:00Z`)),
      ],
      [d1, d2, d3, TODAY],
    );

    expect(rows).toStrictEqual([
      {
        number: STRETCH,
        text: "Task 1",
        marks: ["done", "missed", "done", "pending"],
      },
      {
        number: SKETCH,
        text: "Task 2",
        marks: ["done", "unadded", "done", "done"],
      },
    ]);
  });

  test.for([
    ["weekly", ["2026-10-26", "2026-11-02", "2026-11-09", "2026-11-16"]],
    ["monthly", ["2026-08-01", "2026-09-01", "2026-10-01", "2026-11-01"]],
  ] as const)(
    "a one-off task made %s has missed no period before the one it first repeated in",
    ([cadence, dates]) => {
      const [, , repeating] = dates;
      const rows = markRows(
        history({}),
        [madeRecurring(repeating, cadence)],
        dates,
      );

      expect(rows[0]?.marks).toStrictEqual([
        "unadded",
        "unadded",
        "missed",
        "pending",
      ]);
    },
  );

  test("a period checked off before the task repeated stays done", () => {
    const [d1, d2, d3] = ["2026-11-17", "2026-11-18", "2026-11-19"];
    const rows = markRows(
      history({ [STRETCH]: [d1] }),
      [madeRecurring(d3)],
      [d1, d2, d3],
    );

    expect(rows[0]?.marks).toStrictEqual(["done", "unadded", "missed"]);
  });

  test("a task with no saved start of repeating counts from when it was added", () => {
    const [d1, d2] = ["2026-11-18", "2026-11-19"];
    const rows = markRows(
      history({}),
      [
        {
          ...tracked(STRETCH, false, new Date(`${d2}T09:00:00Z`)),
          recurringSince: null,
        },
      ],
      [d1, d2, TODAY],
    );

    expect(rows[0]?.marks).toStrictEqual(["unadded", "missed", "pending"]);
  });

  test("a task added late in the evening is added on its owner's date", () => {
    const rows = markRows(
      { ...history({}), timeZone: "America/Los_Angeles" },
      [tracked(STRETCH, false, new Date(`${TODAY}T03:00:00Z`))],
      ["2026-11-18", "2026-11-19", TODAY],
    );

    expect(rows[0]?.marks).toStrictEqual(["unadded", "missed", "pending"]);
  });

  test("a date after a grimoire's today is untracked", () => {
    const rows = markRows(
      history({}),
      [tracked(STRETCH, false)],
      [TODAY, "2026-11-21"],
    );

    expect(rows[0]?.marks).toStrictEqual(["pending", "untracked"]);
  });

  test("a mark today changes the task's own check", () => {
    const tasks = [tracked(STRETCH, false)];
    const before = history({});
    const after = withMark(before, tasks, {
      number: STRETCH,
      date: TODAY,
      done: true,
    });

    expect(after.history).toBe(before);
    expect(after.tasks).toStrictEqual([tracked(STRETCH, true)]);
  });

  test("a mark on an earlier date adds or takes back that day", () => {
    const [d1, d2] = ["2026-11-18", "2026-11-19"];
    const tasks = [tracked(STRETCH, false)];
    const marked = withMark(history({ [STRETCH]: [d2] }), tasks, {
      number: STRETCH,
      date: d1,
      done: true,
    });

    expect(marked.tasks).toBe(tasks);
    expect(marked.history.checkOffs).toStrictEqual([
      { number: STRETCH, dates: [d1, d2], earlierStreak: 0 },
    ]);
    expect(
      withMark(marked.history, tasks, {
        number: STRETCH,
        date: d2,
        done: false,
      }).history.checkOffs,
    ).toStrictEqual([{ number: STRETCH, dates: [d1], earlierStreak: 0 }]);
  });

  test("a mark in the current week changes a weekly task's own check", () => {
    const tasks = [tracked(STRETCH, false, ADDED, "weekly")];
    const before = history({});
    const after = withMark(before, tasks, {
      number: STRETCH,
      date: "2026-11-16",
      done: true,
    });

    expect(after.history).toBe(before);
    expect(after.tasks[0]?.done).toBe(true);
  });

  test("a mark in an earlier month adds that month, or takes back every check-off in it", () => {
    const tasks = [tracked(STRETCH, false, ADDED, "monthly")];
    const before = history({ [STRETCH]: ["2026-10-03", "2026-10-20"] });

    expect(
      withMark(before, tasks, {
        number: STRETCH,
        date: "2026-10-01",
        done: false,
      }).history.checkOffs,
    ).toStrictEqual([{ number: STRETCH, dates: [], earlierStreak: 0 }]);
    expect(
      withMark(before, tasks, {
        number: STRETCH,
        date: "2026-09-01",
        done: true,
      }).history.checkOffs,
    ).toStrictEqual([
      {
        number: STRETCH,
        dates: ["2026-09-01", "2026-10-03", "2026-10-20"],
        earlierStreak: 0,
      },
    ]);
  });
});
