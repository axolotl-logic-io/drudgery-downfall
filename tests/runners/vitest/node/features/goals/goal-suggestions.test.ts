import { describe, expect, test } from "vitest";
import {
  sampleGoalId,
  samplePassageId,
  sampleTaskId,
} from "#tests/runners/vitest/shared/id-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import {
  EMPTY_HOME,
  type HomeSample,
  sampleHomeGoal,
  sampleHomePart,
  sampleHomeTask,
  sampleRecord,
} from "#tests/shared/home-test-kit.ts";
import { samplePassage } from "#tests/shared/passage-test-kit.ts";
import type { HomePart, HomeTask } from "@/domain/features/home/home-items.ts";
import type { InboxItem } from "@/domain/features/inbox/inbox-item.ts";
import { TASK_ID } from "@/domain/features/passages/task.ts";
import { goalSuggestions, withSuggestionChange } from "@/rules/features/goals/goal-suggestions.ts";

// A Wednesday.
const TODAY = "2026-12-23";
const WEDNESDAY = 3;
const THURSDAY = 4;
const DAYS = Array.from({ length: 14 }, (_, day) => `2026-12-${day + 10}`);
const THESIS = sampleHomeGoal({ id: sampleGoalId(), name: "Thesis", today: TODAY });
const LIFE = sampleHomeGoal({ id: sampleGoalId(), name: "Life", today: TODAY });
const HABITS = samplePassage({ id: samplePassageId(), name: null, type: "habit" });
const TASKS = samplePassage({ id: samplePassageId(), name: null, type: "task" });

// The choice depends on the ID, so these are the same in each run.
function fixedId(number: number): HomeTask["id"] {
  return TASK_ID.parse(`00000000-0000-4000-8000-00000000000${number}`);
}

function habit(text: string, values?: Partial<HomeTask>): HomeTask {
  return sampleHomeTask({
    goalId: THESIS.id,
    id: sampleTaskId(),
    text,
    passage: HABITS,
    ...values,
  });
}

function task(text: string, values?: Partial<HomeTask>): HomeTask {
  return habit(text, { passage: TASKS, recurring: false, recurringSince: null, ...values });
}

function essay(name: string, values?: Partial<HomePart>): HomePart {
  return sampleHomePart({
    goalId: THESIS.id,
    id: samplePassageId(),
    name,
    type: "essay",
    ...values,
  });
}

function suggested(home: Partial<HomeSample>): readonly InboxItem[] {
  return goalSuggestions({ ...EMPTY_HOME, goals: [THESIS, LIFE], ...home });
}

function onlySuggestion(home: Partial<HomeSample>): InboxItem {
  const [item] = suggested(home);
  requireTestCondition(item !== undefined, "There is a suggestion");
  return item;
}

function suggestedIds(home: Partial<HomeSample>): readonly string[] {
  return suggested(home).map(({ id }) => id);
}

describe("the suggestion for a goal", () => {
  const MANY = [1, 2, 3, 4, 5].map((number) => task(`Task ${number}`, { id: fixedId(number) }));

  test("is one of its items, for each goal that has some", () => {
    const write = habit("Write");
    const passport = task("Renew passport", { goalId: LIFE.id });

    expect(suggested({ tasks: [write, passport] })).toMatchObject([
      { kind: "habit", id: write.id, goal: { id: THESIS.id, name: "Thesis" } },
      { kind: "task", id: passport.id, goal: { id: LIFE.id, name: "Life" } },
    ]);
    expect(suggested({ tasks: [write] })).toHaveLength(1);
    expect(suggested({})).toStrictEqual([]);
  });

  test("is the same in any order of the items, and differs between days", () => {
    const chosen = DAYS.map((today) => {
      const goals = [{ ...THESIS, today }];
      const ids = suggestedIds({ goals, tasks: MANY });
      expect(suggestedIds({ goals, tasks: MANY.toReversed() })).toStrictEqual(ids);
      return ids[0];
    });

    expect(new Set(chosen).size).toBeGreaterThan(1);
  });

  test("is for today if anything is", () => {
    const later = task("Later", { days: [THURSDAY] });
    const spare = habit("Spare", { days: [THURSDAY], cadence: "weekly" });
    const now = task("Now", { days: [WEDNESDAY] });

    expect(suggestedIds({ tasks: [later, spare, now] })).toStrictEqual([now.id]);
  });

  test("is otherwise a habit that hasn't reached its aim", () => {
    const met = habit("Met", { days: [THURSDAY], cadence: "weekly" });
    const unmet = habit("Unmet", { days: [THURSDAY], cadence: "weekly", aimTimes: 2 });
    const records = [sampleRecord(met.id, ".x."), sampleRecord(unmet.id, ".x.")];

    expect(suggestedIds({ tasks: [met, unmet], records })).toStrictEqual([unmet.id]);
    expect(suggestedIds({ tasks: [met], records })).toStrictEqual([]);
  });

  test("is never something snoozed", () => {
    const [first] = MANY;
    requireTestCondition(first !== undefined, "There are tasks");

    expect(suggestedIds({ tasks: [first], snoozes: [{ id: first.id }] })).toStrictEqual([]);
  });
});

describe("the suggestion once someone works on it", () => {
  test("stays, and is done, when it's a task", () => {
    const tasks = [1, 2, 3, 4, 5].map((number) => task(`Task ${number}`, { id: fixedId(number) }));
    const { id } = onlySuggestion({ tasks });
    const after = tasks.map((each) =>
      each.id === id ? { ...each, checkedOff: true, checkedOffOn: TODAY } : each,
    );

    expect(suggested({ tasks: after, records: [sampleRecord(id, "x")] })).toMatchObject([
      { kind: "task", id, task: { checkedOff: true } },
    ]);
  });

  test("stays, with its new count, when it's a habit", () => {
    const tasks = [1, 2, 3, 4, 5].map((number) =>
      habit(`Habit ${number}`, { id: fixedId(number) }),
    );
    const { id } = onlySuggestion({ tasks });

    expect(suggested({ tasks, records: [sampleRecord(id, "x")] })).toMatchObject([
      { kind: "habit", id, habit: { timesInPeriod: 1 } },
    ]);
  });

  test("stays when it's an essay", () => {
    const parts = ["Rivers", "Lakes", "Seas"].map((name) => essay(name));
    const { id } = onlySuggestion({ parts });

    expect(suggested({ parts, records: [sampleRecord(id, "x")] })).toMatchObject([
      { kind: "essay", id },
    ]);
  });

  test("isn't a task that was done on an earlier day", () => {
    const done = task("Done", { checkedOff: true, checkedOffOn: "2026-12-22" });

    expect(suggested({ tasks: [done], records: [sampleRecord(done.id, ".x")] })).toStrictEqual([]);
  });
});

describe("a change to a suggestion before it's saved", () => {
  test("checks a task off, and takes that back", () => {
    const item = onlySuggestion({ tasks: [task("Renew passport")] });
    const done = withSuggestionChange(item, { kind: "check", checkedOff: true });

    expect(done).toMatchObject({ task: { checkedOff: true } });
    expect(withSuggestionChange(done, { kind: "check", checkedOff: false })).toStrictEqual(item);
  });

  test("adds a time to a habit, and takes one back", () => {
    const item = onlySuggestion({ tasks: [habit("Write")] });
    const done = withSuggestionChange(item, { kind: "mark", date: TODAY, done: true });

    expect(done).toMatchObject({ habit: { timesInPeriod: 1 } });
    expect(withSuggestionChange(done, { kind: "mark", date: TODAY, done: false })).toMatchObject({
      habit: { timesInPeriod: 0 },
    });
  });

  test("leaves an essay as it is", () => {
    const item = onlySuggestion({ parts: [essay("Rivers")] });

    expect(withSuggestionChange(item, { kind: "check", checkedOff: true })).toBe(item);
    expect(withSuggestionChange(item, { kind: "mark", date: TODAY, done: true })).toBe(item);
  });
});
