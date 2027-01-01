import { describe, expect, test } from "vitest";
import {
  sampleGoalId,
  samplePassageId,
  sampleTaskId,
} from "#tests/runners/vitest/shared/id-test-kit.ts";
import {
  EMPTY_HOME,
  sampleHomeGoal,
  sampleHomePart,
  sampleHomeTask,
  sampleRecord,
} from "#tests/shared/home-test-kit.ts";
import { samplePassage } from "#tests/shared/passage-test-kit.ts";
import type { HomeTask } from "@/domain/features/home/home-items.ts";
import type { ItemConsistency } from "@/domain/features/streaks/consistency.ts";
import { goalsConsistency, itemConsistency } from "@/rules/features/streaks/consistency.ts";

// A Tuesday.
const TODAY = "2026-12-29";
const GOAL = sampleHomeGoal({ id: sampleGoalId(), name: "Life", today: TODAY });
const HABITS = samplePassage({ id: samplePassageId(), name: null, type: "habit" });
const STRETCH = sampleHomeTask({
  goalId: GOAL.id,
  id: sampleTaskId(),
  text: "Stretch",
  passage: HABITS,
  createdAt: new Date("2020-01-01T09:00:00Z"),
});

/** The numbers of one habit, whose record ends today. */
function habitWith(record: string, values?: Partial<HomeTask>): ItemConsistency | undefined {
  const habit = { ...STRETCH, ...values };
  const [found] = goalsConsistency({
    ...EMPTY_HOME,
    goals: [GOAL],
    tasks: [habit],
    records: [sampleRecord(habit.id, record)],
  });
  const [item] = found?.items ?? [];
  return item?.kind === "task" ? undefined : item;
}

function addedOn(date: string): Partial<HomeTask> {
  const added = new Date(`${date}T09:00:00Z`);
  return { createdAt: added, recurringSince: added };
}

function counts(item: ItemConsistency | undefined, part: "done" | "of"): readonly number[] {
  return (item?.weekdays ?? []).map((share) => share[part]);
}

describe("the rows", () => {
  test("show every item under its goal, and leave out a goal with none", () => {
    const other = sampleHomeGoal({ id: sampleGoalId(), name: "Thesis", today: TODAY });
    const empty = sampleHomeGoal({ id: sampleGoalId(), name: "Choir", today: TODAY });
    const passport = sampleHomeTask({
      goalId: GOAL.id,
      id: sampleTaskId(),
      text: "Renew passport",
      passage: samplePassage({ id: samplePassageId(), name: null, type: "task" }),
      checkedOff: true,
      checkedOffOn: "2026-12-28",
    });
    const rivers = sampleHomePart({
      goalId: other.id,
      id: samplePassageId(),
      name: "Rivers",
      type: "essay",
      days: [],
    });
    const found = goalsConsistency({
      goals: [GOAL, empty, other],
      tasks: [STRETCH, passport],
      parts: [rivers],
      records: [sampleRecord(rivers.id, "x.", "41")],
    });

    expect(found).toMatchObject([
      {
        goal: { name: "Life" },
        items: [
          { kind: "habit", name: "Stretch", aim: { times: 1, cadence: "daily" } },
          { kind: "task", name: "Renew passport", doneOn: "2026-12-28" },
        ],
      },
      {
        goal: { name: "Thesis" },
        items: [{ kind: "essay", name: "Rivers", aim: undefined, total: "41" }],
      },
    ]);
  });
});

describe("the weekday circles", () => {
  test("cover 52 of each weekday, and count a day once however often it was done", () => {
    const item = habitWith("3x.");

    expect(counts(item, "of")).toStrictEqual([52, 52, 52, 52, 52, 52, 52]);
    expect(counts(item, "done")).toStrictEqual([1, 0, 0, 0, 0, 0, 1]);
  });

  test("count only the weekdays since a new habit was added", () => {
    expect(counts(habitWith("", addedOn("2026-12-20")), "of")).toStrictEqual([2, 1, 1, 1, 1, 1, 2]);
  });

  test("count today once it is done", () => {
    expect(counts(habitWith("x", addedOn(TODAY)), "of")).toStrictEqual([0, 1, 0, 0, 0, 0, 0]);
  });

  test("tell which weekdays are scheduled, and count what was done on the others", () => {
    const item = habitWith("x.", { days: [2, 4] });

    expect(item?.weekdays.map(({ scheduled }) => scheduled)).toStrictEqual([
      false,
      true,
      false,
      true,
      false,
      false,
      false,
    ]);
    expect(counts(item, "done")).toStrictEqual([1, 0, 0, 0, 0, 0, 0]);
  });

  test("are all open for an item with no days", () => {
    expect(habitWith("", { days: [] })?.weekdays.every(({ scheduled }) => scheduled)).toBe(true);
  });
});

describe("the average", () => {
  const half = `${"x".repeat(15)}.`;

  test.for([
    { name: "a week", values: {}, unit: "week", average: 3.5, change: 7 },
    {
      name: "a day, for a habit with several times a day",
      values: { aimTimes: 2 },
      unit: "day",
      average: 0.5,
      change: 1,
    },
    {
      name: "a month, for a habit with an aim for the month",
      values: { cadence: "monthly" },
      unit: "month",
      average: (15 / 91) * (365 / 12),
      change: 15.2,
    },
  ] as const)("is in times $name", ({ values, unit, average, change }) => {
    const found = habitWith(half, values)?.average;

    expect(found?.unit).toBe(unit);
    expect(found?.average).toBeCloseTo(average);
    expect(found?.change).toBeCloseTo(change);
    expect(found?.line.at(-1)).toBeGreaterThan(0);
  });

  test("counts every time in a day", () => {
    expect(habitWith(`${"2".repeat(30)}.`)?.average.average).toBeCloseTo(14);
  });

  test("is none for a habit that nobody did", () => {
    expect(habitWith("")?.average).toMatchObject({ average: 0, change: 0 });
  });

  test("has a flat line for a habit that has no days and that nobody did", () => {
    const line = habitWith("", { days: [] })?.average.line;

    expect(new Set(line)).toStrictEqual(new Set([0]));
  });

  test("waits until a new habit's line can start", () => {
    expect(habitWith("", addedOn("2026-12-23"))?.average).toMatchObject({
      average: undefined,
      change: undefined,
      line: [],
    });
    expect(habitWith("", addedOn("2026-12-22"))?.average).toMatchObject({
      average: 0,
      change: undefined,
    });
  });

  test("counts days filled in from before the habit was added", () => {
    expect(habitWith("xxxxxxx", addedOn(TODAY))?.average.average).toBeCloseTo(7);
  });
});

describe("a habit's own page", () => {
  test("counts a day once from the habit's whole history, however often it was done", () => {
    const found = itemConsistency(
      STRETCH,
      {
        since: "2026-11-01",
        checkOffs: [
          { date: "2026-11-30", times: 1 },
          { date: "2026-12-28", times: 2 },
        ],
      },
      TODAY,
    );

    // Both days are Mondays.
    expect(counts(found, "done")).toStrictEqual([2, 0, 0, 0, 0, 0, 0]);
  });
});
