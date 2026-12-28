import { describe, expect, test } from "vitest";
import { sampleTrackedTask } from "#tests/runners/vitest/shared/tracked-task-test-kit.ts";
import { samplePassage, sampleTask } from "#tests/shared/passage-test-kit.ts";
import type { OneOffTask } from "@/domain/features/inbox/inbox-task.ts";
import { PASSAGE_ID } from "@/domain/features/passages/passage.ts";
import { TASK_ID } from "@/domain/features/passages/task.ts";
import type { StreakGrimoire } from "@/domain/features/streaks/streak-grimoire.ts";
import type {
  Cadence,
  TrackedTask,
} from "@/domain/features/streaks/streaks.ts";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";
import {
  awakeTasks,
  inboxTasks,
  withInboxChange,
} from "@/rules/features/inbox/inbox.ts";

const READ_NUMBER = 3;
const THESIS = GRIMOIRE_ID.parse("00000000-0000-4000-8000-000000000901");
const LIFE = GRIMOIRE_ID.parse("00000000-0000-4000-8000-000000000902");
const TASKS = samplePassage({
  id: PASSAGE_ID.parse("00000000-0000-4000-8000-000000000921"),
  name: "Tasks",
});

function tracked(
  number: number,
  text: string,
  cadence: Cadence,
  isDone = false,
): TrackedTask {
  return sampleTrackedTask({
    number,
    text,
    cadence,
    done: isDone,
    createdAt: new Date("2026-01-01T00:00:00Z"),
  });
}

function grimoire(
  id: typeof THESIS,
  name: string,
  tasks: readonly TrackedTask[],
): StreakGrimoire {
  return {
    grimoire: { id, name },
    history: { today: "2026-12-23", timeZone: "UTC", checkOffs: [] },
    tasks,
  };
}

const GRIMOIRES: readonly StreakGrimoire[] = [
  grimoire(THESIS, "Thesis", [
    tracked(1, "Back up", "monthly"),
    tracked(2, "Write", "daily"),
    tracked(READ_NUMBER, "Read", "daily", true),
  ]),
  grimoire(LIFE, "Life", [
    tracked(1, "Call Mum", "weekly"),
    tracked(2, "Walk", "daily"),
  ]),
];
const ONE_OFFS: readonly OneOffTask[] = [
  {
    ...sampleTask({
      id: TASK_ID.parse("00000000-0000-4000-8000-000000000911"),
      text: "Renew passport",
    }),
    taskNumber: READ_NUMBER,
    passage: TASKS,
    grimoire: { id: LIFE, name: "Life" },
  },
];
const HOME: Parameters<typeof inboxTasks>[0] = {
  streaks: GRIMOIRES,
  oneOffs: ONE_OFFS,
  snoozes: [],
  usualPlaces: [],
};
const PASSPORT = { grimoireId: LIFE, number: READ_NUMBER } as const;
const WALK = { grimoireId: LIFE, number: 2 } as const;

function texts(tasks: ReturnType<typeof inboxTasks>): readonly string[] {
  return tasks.map(({ text }) => text);
}

describe("the Inbox", () => {
  test("lists what isn't checked off: daily, weekly, monthly, then one-off tasks", () => {
    expect(texts(inboxTasks(HOME))).toStrictEqual([
      "Write",
      "Walk",
      "Call Mum",
      "Back up",
      "Renew passport",
    ]);
  });

  test("puts recurring tasks with a usual place first, whatever their cadence, and one-off tasks last", () => {
    const backUp = tracked(1, "Back up", "monthly");
    const write = tracked(2, "Write", "daily");
    const callMum = tracked(READ_NUMBER, "Call Mum", "weekly");
    const tasks = inboxTasks({
      ...HOME,
      streaks: [grimoire(THESIS, "Thesis", [write, callMum, backUp])],
      usualPlaces: [
        { id: callMum.id, earliness: 0 },
        { id: backUp.id, earliness: 1 },
      ],
    });

    expect(texts(tasks)).toStrictEqual([
      "Back up",
      "Call Mum",
      "Write",
      "Renew passport",
    ]);
  });

  test("hides only the snoozed task, not another grimoire's with its number", () => {
    expect(
      texts(awakeTasks(inboxTasks({ ...HOME, snoozes: [WALK] }))),
    ).toStrictEqual(["Write", "Call Mum", "Back up", "Renew passport"]);
  });

  test("hides a snoozed one-off task", () => {
    const tasks = inboxTasks({ ...HOME, snoozes: [PASSPORT] });

    expect(texts(awakeTasks(tasks))).toStrictEqual([
      "Write",
      "Walk",
      "Call Mum",
      "Back up",
    ]);
  });

  test("a snooze hides a task until it is ended, alone or with every other", () => {
    const tasks = inboxTasks(HOME);
    const snoozed = withInboxChange(tasks, {
      kind: "snooze",
      ...WALK,
      snoozed: true,
    });

    expect(texts(awakeTasks(snoozed))).not.toContain("Walk");
    expect(
      withInboxChange(snoozed, { kind: "snooze", ...WALK, snoozed: false }),
    ).toStrictEqual(tasks);
    expect(withInboxChange(snoozed, { kind: "unsnooze-all" })).toStrictEqual(
      tasks,
    );
  });

  test("a task checked off leaves", () => {
    const left = withInboxChange(inboxTasks(HOME), {
      kind: "check-off",
      ...WALK,
    });

    expect(texts(left)).toStrictEqual([
      "Write",
      "Call Mum",
      "Back up",
      "Renew passport",
    ]);
  });
});
