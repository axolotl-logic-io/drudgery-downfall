import { describe, expect, test } from "vitest";
import { sampleGrimoireId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { samplePassage } from "#tests/shared/passage-test-kit.ts";
import { PASSAGE_ID } from "@/domain/features/passages/passage.ts";
import { TASK_ID } from "@/domain/features/passages/task.ts";
import type {
  TaskConsistency,
  TaskYear,
} from "@/domain/features/streaks/consistency.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import { tasksConsistency } from "@/rules/features/streaks/consistency.ts";

// A Tuesday.
const TODAY = "2026-12-29";
const LONG_AGO = "2020-01-01";
const GRIMOIRE_ID = sampleGrimoireId("6f1c2a8e-3b4d-4e5f-8a9b-0c1d2e3f4a5b");
const PASSAGE = samplePassage({
  id: PASSAGE_ID.parse("a0c7c952-9f82-4640-9584-45e01b0c2513"),
  name: "Tasks",
});
const NO_DAYS = [0, 0, 0, 0, 0, 0, 0];

function consistencyOf(
  cadence: Cadence,
  since: string,
  year?: Partial<TaskYear>,
): TaskConsistency | undefined {
  const added = new Date(`${since}T09:00:00Z`);
  const years: TaskYear[] = [];
  if (year !== undefined) {
    years.push({
      grimoireId: GRIMOIRE_ID,
      number: 1,
      weekdays: NO_DAYS,
      recent: [],
      oldest: null,
      ...year,
    });
  }
  const [found] = tasksConsistency(
    [
      {
        grimoire: { id: GRIMOIRE_ID, name: "Life" },
        history: { today: TODAY, timeZone: "UTC", checkOffs: [] },
        tasks: [
          {
            id: TASK_ID.parse("5d0f43d4-4b0c-4cb5-9d5c-3a8f3e1c0b21"),
            number: 1,
            text: "Stretch",
            cadence,
            done: false,
            createdAt: added,
            recurringSince: added,
            passage: PASSAGE,
          },
        ],
      },
    ],
    years,
  );
  return found;
}

function ages(from: number, to: number): number[] {
  return Array.from({ length: to - from + 1 }, (_, place) => from + place);
}

describe("the weekday circles", () => {
  test.for([
    { cadence: "daily", of: 52 },
    { cadence: "weekly", of: 52 },
    { cadence: "monthly", of: 12 },
  ] as const)("a $cadence task's are out of $of", ({ cadence, of }) => {
    const weekdays = [7, 6, 5, 4, 3, 2, 1];

    expect(
      consistencyOf(cadence, LONG_AGO, { weekdays, recent: [1], oldest: 1 })
        ?.weekdays,
    ).toStrictEqual(weekdays.map((done) => ({ done, of })));
  });

  test("a new daily task's count only the weekdays since it was added", () => {
    const shares = consistencyOf("daily", "2026-12-20")?.weekdays;

    expect(shares?.map(({ of }) => of)).toStrictEqual([2, 1, 1, 1, 1, 1, 2]);
  });

  test("today counts once it is done", () => {
    const shares = consistencyOf("daily", TODAY, { recent: [0], oldest: 0 });

    expect(shares?.weekdays.map(({ of }) => of)).toStrictEqual([
      0, 1, 0, 0, 0, 0, 0,
    ]);
  });
});

describe("the average", () => {
  test.for([
    { cadence: "daily", recent: ages(1, 15), average: 3.5, change: 7 },
    { cadence: "weekly", recent: ages(1, 13), average: 52 / 12, change: 3.3 },
    { cadence: "monthly", recent: ages(1, 6), average: 1.5, change: 3 },
  ] as const)(
    "a $cadence task's is over its own span, in its own unit",
    ({ cadence, recent, average, change }) => {
      const found = consistencyOf(cadence, LONG_AGO, {
        recent,
        oldest: recent.length,
      });

      expect(found?.average).toBeCloseTo(average);
      expect(found?.change).toBe(change);
      expect(found?.line.at(-1)).toBe(1);
    },
  );

  test("a week that isn't finished is no miss", () => {
    const recent = ages(1, 16);

    expect(
      consistencyOf("weekly", LONG_AGO, { recent, oldest: 16 }),
    ).toMatchObject({ average: 52 / 12, change: 0 });
  });

  test("a task that nobody did has an average of none", () => {
    expect(consistencyOf("daily", LONG_AGO)).toMatchObject({
      average: 0,
      change: 0,
    });
  });

  test("a new task has none until its line can start", () => {
    expect(consistencyOf("daily", "2026-12-23")).toMatchObject({
      average: undefined,
      change: undefined,
      line: [],
    });
    expect(consistencyOf("daily", "2026-12-22")).toMatchObject({
      average: 0,
      change: undefined,
    });
  });

  test("squares filled in from before the task repeated count", () => {
    expect(
      consistencyOf("daily", TODAY, { recent: ages(0, 6), oldest: 6 }),
    ).toMatchObject({ average: 7 });
  });
});
