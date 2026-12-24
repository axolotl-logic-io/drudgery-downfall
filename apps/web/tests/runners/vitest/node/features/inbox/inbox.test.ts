import { describe, expect, test } from "vitest";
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

function tracked(
  number: number,
  text: string,
  cadence: Cadence,
  isDone = false,
): TrackedTask {
  const createdAt = new Date("2026-01-01T00:00:00Z");
  return { number, text, cadence, done: isDone, createdAt };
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
const WALK = { grimoireId: LIFE, number: 2 } as const;

function texts(tasks: ReturnType<typeof inboxTasks>): readonly string[] {
  return tasks.map(({ text }) => text);
}

describe("the Inbox", () => {
  test("lists what isn't checked off, daily tasks first", () => {
    expect(texts(inboxTasks(GRIMOIRES, []))).toStrictEqual([
      "Write",
      "Walk",
      "Call Mum",
      "Back up",
    ]);
  });

  test("hides only the snoozed task, not another grimoire's with its number", () => {
    expect(texts(awakeTasks(inboxTasks(GRIMOIRES, [WALK])))).toStrictEqual([
      "Write",
      "Call Mum",
      "Back up",
    ]);
  });

  test("a snooze hides a task until it is ended, alone or with every other", () => {
    const tasks = inboxTasks(GRIMOIRES, []);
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
    const left = withInboxChange(inboxTasks(GRIMOIRES, []), {
      kind: "check-off",
      ...WALK,
    });

    expect(texts(left)).toStrictEqual(["Write", "Call Mum", "Back up"]);
  });
});
