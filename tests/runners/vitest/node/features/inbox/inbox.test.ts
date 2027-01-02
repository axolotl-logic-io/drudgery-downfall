import { describe, expect, test } from "vitest";
import {
  sampleGoalId,
  samplePassageId,
  sampleTaskId,
} from "#tests/runners/vitest/shared/id-test-kit.ts";
import {
  EMPTY_HOME,
  type HomeSample,
  sampleHomeGoal,
  sampleHomePart,
  sampleHomeTask,
  sampleRecord,
} from "#tests/shared/home-test-kit.ts";
import { samplePassage } from "#tests/shared/passage-test-kit.ts";
import type { HomeTask } from "@/domain/features/home/home-items.ts";
import type { InboxItem } from "@/domain/features/inbox/inbox-item.ts";
import {
  awakeItems,
  inboxItems,
  inKeptOrder,
  itemsByGoal,
  withInboxChange,
} from "@/rules/features/inbox/inbox.ts";

// A Wednesday.
const TODAY = "2026-12-23";
const TUESDAY = 2;
const WEDNESDAY = 3;
const THURSDAY = 4;
const THESIS = sampleHomeGoal({ id: sampleGoalId(), name: "Thesis", today: TODAY });
const LIFE = sampleHomeGoal({ id: sampleGoalId(), name: "Life", today: TODAY });
const HABITS = samplePassage({ id: samplePassageId(), name: null, type: "habit" });
const TASKS = samplePassage({ id: samplePassageId(), name: null, type: "task" });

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

const WRITE = habit("Write");
const WALK = habit("Walk", { goalId: LIFE.id });
const PASSPORT = task("Renew passport", { goalId: LIFE.id });
const RIVERS = sampleHomePart({
  goalId: THESIS.id,
  id: samplePassageId(),
  name: "Rivers",
  type: "essay",
});
const HOME: HomeSample = {
  ...EMPTY_HOME,
  goals: [THESIS, LIFE],
  tasks: [PASSPORT, WRITE, WALK],
  parts: [RIVERS],
};

function nameOf(item: InboxItem): string {
  if (item.kind === "habit") {
    return item.habit.text;
  }
  return item.kind === "task" ? item.task.text : (item.passage.name ?? "");
}

function names(home: Partial<HomeSample>): readonly string[] {
  return inboxItems({ ...EMPTY_HOME, goals: [THESIS, LIFE], ...home }).map(nameOf);
}

describe("what the Inbox lists", () => {
  test("each goal's habits, then its tasks and essays", () => {
    expect(names(HOME)).toStrictEqual(["Write", "Rivers", "Walk", "Renew passport"]);
  });

  test("in a goal, the habits that someone usually does first come first", () => {
    const read = habit("Read");

    expect(
      names({
        tasks: [WRITE, read],
        usualPlaces: [
          { id: WRITE.id, earliness: 0 },
          { id: read.id, earliness: 1 },
        ],
      }),
    ).toStrictEqual(["Read", "Write"]);
  });

  test("the items stay with their goal, even when another goal's are for today", () => {
    const read = habit("Read");

    expect(
      names({
        ...HOME,
        tasks: [PASSPORT, WRITE, WALK, read],
        records: [sampleRecord(WRITE.id, "x")],
        usualPlaces: [{ id: WALK.id, earliness: 1 }],
      }),
    ).toStrictEqual(["Read", "Write", "Rivers", "Walk", "Renew passport"]);
  });

  test("a habit has its last seven days", () => {
    const [item] = inboxItems({
      ...HOME,
      tasks: [WRITE],
      records: [sampleRecord(WRITE.id, "x........2x")],
    });

    expect(item).toMatchObject({
      kind: "habit",
      habit: { timesToday: 1 },
      days: [
        { date: "2026-12-22", times: 2 },
        { date: TODAY, times: 1 },
      ],
    });
  });

  test("the items are in a group for each goal, with its date today", () => {
    const tokyo = { ...LIFE, today: "2026-12-24" };
    const groups = itemsByGoal(inboxItems({ ...HOME, goals: [THESIS, tokyo] }));

    expect(
      groups.map(({ goal, today, items }) => [goal.name, today, items.map(nameOf)]),
    ).toStrictEqual([
      ["Thesis", TODAY, ["Write", "Rivers"]],
      ["Life", "2026-12-24", ["Walk", "Renew passport"]],
    ]);
  });
});

describe("when a habit is in the Inbox", () => {
  test.for<{
    readonly name: string;
    readonly days: number[];
    readonly done: string;
    readonly isListed: boolean;
  }>([
    { name: "its day is today", days: [WEDNESDAY], done: "", isListed: true },
    { name: "its day is today and its aim is met", days: [WEDNESDAY], done: "x", isListed: true },
    { name: "its days are others", days: [TUESDAY, THURSDAY], done: "", isListed: false },
    {
      name: "it was done today on another day's schedule",
      days: [THURSDAY],
      done: "x",
      isListed: false,
    },
    { name: "it has no day", days: [], done: "", isListed: false },
  ])("$name: $isListed", ({ days, done, isListed }) => {
    const item = habit("Write", { days });

    expect(names({ tasks: [item], records: [sampleRecord(item.id, done)] })).toStrictEqual(
      isListed ? ["Write"] : [],
    );
  });
});

describe("when a habit still needs doing today", () => {
  test.for<{
    readonly name: string;
    readonly values: Partial<HomeTask>;
    readonly done: string;
    readonly isDue: boolean;
  }>([
    { name: "it isn't done", values: {}, done: "", isDue: true },
    { name: "its aim for today is met", values: {}, done: "x", isDue: false },
    { name: "its aim for today isn't met", values: { aimTimes: 2 }, done: "x", isDue: true },
    {
      name: "it was done today and is for the week",
      values: { cadence: "weekly", aimTimes: 3 },
      done: "x",
      isDue: false,
    },
    {
      name: "the week needs more times",
      values: { cadence: "weekly", aimTimes: 3 },
      done: "xx.",
      isDue: true,
    },
    {
      name: "the week's aim is met",
      values: { cadence: "weekly", aimTimes: 2 },
      done: "xx.",
      isDue: false,
    },
    {
      name: "only last week met its aim",
      values: { cadence: "weekly" },
      done: "x...",
      isDue: true,
    },
    {
      name: "the month's aim is met",
      values: { cadence: "monthly" },
      done: "x...............",
      isDue: false,
    },
  ])("$name: $isDue", ({ values, done, isDue }) => {
    const item = habit("Write", values);

    const notDue = habit("Read");

    // The other habit usually comes first, so only one that still needs doing comes before it.
    expect(
      names({
        tasks: [notDue, item],
        records: [sampleRecord(item.id, done), sampleRecord(notDue.id, "x")],
        usualPlaces: [{ id: notDue.id, earliness: 1 }],
      }),
    ).toStrictEqual(isDue ? ["Write", "Read"] : ["Read", "Write"]);
  });
});

describe("when another item is in the Inbox", () => {
  const monday = new Date("2026-12-21T12:00:00Z");

  test.for<{
    readonly name: string;
    readonly values: Partial<HomeTask>;
    readonly isListed: boolean;
  }>([
    { name: "its day is today", values: { days: [WEDNESDAY] }, isListed: true },
    { name: "its day passed without it", values: { days: [TUESDAY] }, isListed: false },
    { name: "its day is still to come", values: { days: [THURSDAY] }, isListed: false },
    { name: "it has no day", values: { days: [] }, isListed: false },
    { name: "it is done", values: { checkedOff: true, checkedOffOn: TODAY }, isListed: false },
  ])("a task, when $name: $isListed", ({ values, isListed }) => {
    const item = task("Renew passport", { createdAt: monday, ...values });

    expect(names({ tasks: [item] })).toStrictEqual(isListed ? ["Renew passport"] : []);
  });

  test("an essay leaves once it has activity today", () => {
    const today = [sampleRecord(RIVERS.id, "x")];
    const yesterday = [sampleRecord(RIVERS.id, "x.")];
    const items = { parts: [RIVERS] };

    expect(names({ ...items, records: today })).toStrictEqual([]);
    expect(names({ ...items, records: yesterday })).toStrictEqual(["Rivers"]);
  });

  test("an essay is there only on its days", () => {
    const days = [TUESDAY];

    expect(
      names({
        parts: [{ ...RIVERS, days }],
      }),
    ).toStrictEqual([]);
  });
});

describe("changes in the Inbox", () => {
  const items = inboxItems(HOME);

  test("a snooze hides only its item", () => {
    const snoozed = inboxItems({ ...HOME, snoozes: [{ id: WALK.id }, { id: RIVERS.id }] });

    expect(awakeItems(snoozed).map(nameOf)).toStrictEqual(["Write", "Renew passport"]);
  });

  test("a snooze lasts until it is ended, alone or with every other", () => {
    const snoozed = withInboxChange(items, {
      kind: "snooze",
      goalId: LIFE.id,
      id: WALK.id,
      snoozed: true,
    });

    expect(awakeItems(snoozed).map(nameOf)).not.toContain("Walk");
    expect(
      withInboxChange(snoozed, { kind: "snooze", goalId: LIFE.id, id: WALK.id, snoozed: false }),
    ).toStrictEqual(items);
    expect(withInboxChange(snoozed, { kind: "unsnooze-all" })).toStrictEqual(items);
  });

  test("a task that is done leaves", () => {
    const left = withInboxChange(items, { kind: "check", id: PASSPORT.id });

    expect(left.map(nameOf)).toStrictEqual(["Write", "Rivers", "Walk"]);
  });

  test("a habit stays in its place with its new count when its aim is met", () => {
    const mark = { kind: "mark", id: WRITE.id, date: TODAY } as const;
    const once = withInboxChange(items, { ...mark, done: true });

    expect(once.map(nameOf)).toStrictEqual(items.map(nameOf));
    expect(once[0]).toMatchObject({ habit: { timesToday: 1, timesInPeriod: 1 } });
    expect(withInboxChange(once, { ...mark, done: false })).toStrictEqual(items);
  });

  test("the habits of each goal can keep an earlier order, with new ones last", () => {
    const kept = inKeptOrder(
      inboxItems({ ...HOME, tasks: [PASSPORT, habit("Read"), WRITE, WALK] }),
      [WALK.id, WRITE.id],
    );

    expect(kept.map(nameOf)).toStrictEqual(["Write", "Read", "Rivers", "Walk", "Renew passport"]);
  });
});
