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
import { awakeItems, inboxItems, withInboxChange } from "@/rules/features/inbox/inbox.ts";

// A Wednesday.
const TODAY = "2026-12-23";
const TUESDAY = 2;
const WEDNESDAY = 3;
const THURSDAY = 4;
const THESIS = sampleHomeGoal({ id: sampleGoalId(), name: "Thesis", today: TODAY });
const LIFE = sampleHomeGoal({ id: sampleGoalId(), name: "Life", today: TODAY });
const HABITS = samplePassage({ id: samplePassageId(), name: null, type: "habit" });
const TASKS = samplePassage({ id: samplePassageId(), name: null, type: "task" });
const TALLIES = samplePassage({ id: samplePassageId(), name: null, type: "tally" });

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
const PAGES = task("Pages", { passage: TALLIES });
const RIVERS = sampleHomePart({
  goalId: THESIS.id,
  id: samplePassageId(),
  name: "Rivers",
  type: "essay",
});
const READING = sampleHomePart({
  goalId: THESIS.id,
  id: samplePassageId(),
  name: "Reading",
  type: "zotero-collection",
});
const HOME: HomeSample = {
  ...EMPTY_HOME,
  goals: [THESIS, LIFE],
  tasks: [PAGES, PASSPORT, WRITE, WALK],
  parts: [READING, RIVERS],
};

function nameOf(item: InboxItem): string {
  return "task" in item ? item.task.text : (item.passage.name ?? "");
}

function names(home: Partial<HomeSample>): readonly string[] {
  return inboxItems({ ...EMPTY_HOME, goals: [THESIS, LIFE], ...home }).map(nameOf);
}

describe("what the Inbox lists", () => {
  test("habits, then tasks, essays, Zotero lists and tallies, from every goal", () => {
    expect(names(HOME)).toStrictEqual([
      "Write",
      "Walk",
      "Renew passport",
      "Rivers",
      "Reading",
      "Pages",
    ]);
  });

  test("the habits that someone usually does first come first", () => {
    expect(
      names({
        ...HOME,
        parts: [],
        usualPlaces: [
          { id: WRITE.id, earliness: 0 },
          { id: WALK.id, earliness: 1 },
        ],
      }),
    ).toStrictEqual(["Walk", "Write", "Renew passport", "Pages"]);
  });
});

describe("when a habit is in the Inbox", () => {
  test.for<{
    readonly name: string;
    readonly values: Partial<HomeTask>;
    readonly done: string;
    readonly isListed: boolean;
  }>([
    { name: "its day has come", values: { days: [WEDNESDAY] }, done: "", isListed: true },
    { name: "today isn't its day", values: { days: [THURSDAY] }, done: "", isListed: false },
    { name: "its aim for today is met", values: {}, done: "x", isListed: false },
    { name: "its aim for today isn't met", values: { aimTimes: 2 }, done: "x", isListed: true },
    {
      name: "it was done today and is for the week",
      values: { cadence: "weekly", aimTimes: 3 },
      done: "x",
      isListed: false,
    },
    {
      name: "the week needs more times",
      values: { cadence: "weekly", aimTimes: 3 },
      done: "xx.",
      isListed: true,
    },
    {
      name: "the week's aim is met",
      values: { cadence: "weekly", aimTimes: 2 },
      done: "xx.",
      isListed: false,
    },
    {
      name: "only last week met its aim",
      values: { cadence: "weekly" },
      done: "x...",
      isListed: true,
    },
    {
      name: "the month's aim is met",
      values: { cadence: "monthly" },
      done: "x...............",
      isListed: false,
    },
  ])("$name: $isListed", ({ values, done, isListed }) => {
    const item = habit("Write", values);

    expect(names({ tasks: [item], records: [sampleRecord(item.id, done)] })).toStrictEqual(
      isListed ? ["Write"] : [],
    );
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
    { name: "its day passed without it", values: { days: [TUESDAY] }, isListed: true },
    { name: "its day is still to come", values: { days: [THURSDAY] }, isListed: false },
    {
      name: "its day was chosen after that day passed",
      values: { days: [TUESDAY], scheduledSince: new Date("2026-12-23T08:00:00Z") },
      isListed: false,
    },
    { name: "it has no day", values: { days: [] }, isListed: false },
    { name: "it is done", values: { checkedOff: true, checkedOffOn: TODAY }, isListed: false },
  ])("a task, when $name: $isListed", ({ values, isListed }) => {
    const item = task("Renew passport", { createdAt: monday, ...values });

    expect(names({ tasks: [item] })).toStrictEqual(isListed ? ["Renew passport"] : []);
  });

  test("a tally, an essay and a list leave once they have activity today", () => {
    const today = [PAGES.id, RIVERS.id, READING.id].map((id) => sampleRecord(id, "x"));
    const yesterday = [PAGES.id, RIVERS.id, READING.id].map((id) => sampleRecord(id, "x."));
    const items = { tasks: [PAGES], parts: [RIVERS, READING] };

    expect(names({ ...items, records: today })).toStrictEqual([]);
    expect(names({ ...items, records: yesterday })).toStrictEqual(["Rivers", "Reading", "Pages"]);
  });

  test("a tally, an essay and a list are there only on their days", () => {
    const days = [TUESDAY];

    expect(
      names({
        tasks: [{ ...PAGES, days }],
        parts: [
          { ...RIVERS, days },
          { ...READING, days: [] },
        ],
      }),
    ).toStrictEqual([]);
  });
});

describe("changes in the Inbox", () => {
  const items = inboxItems(HOME);

  test("a snooze hides only its item", () => {
    const snoozed = inboxItems({ ...HOME, snoozes: [{ id: WALK.id }, { id: RIVERS.id }] });

    expect(awakeItems(snoozed).map(nameOf)).toStrictEqual([
      "Write",
      "Renew passport",
      "Reading",
      "Pages",
    ]);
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

  test("a task that is done leaves, and so does a habit once its aim is met", () => {
    const left = withInboxChange(withInboxChange(items, { kind: "done", id: WALK.id }), {
      kind: "done",
      id: PASSPORT.id,
    });

    expect(left.map(nameOf)).toStrictEqual(["Write", "Rivers", "Reading", "Pages"]);
  });

  test("a habit that needs more times today stays, with its new count", () => {
    const twice = { ...WRITE, aimTimes: 2 };
    const once = withInboxChange(inboxItems({ ...HOME, tasks: [twice], parts: [] }), {
      kind: "done",
      id: twice.id,
    });

    expect(once).toMatchObject([{ id: twice.id, task: { timesToday: 1, timesInPeriod: 1 } }]);
    expect(withInboxChange(once, { kind: "done", id: twice.id })).toStrictEqual([]);
  });
});
