import { describe, expect, test } from "vitest";
import { readExperience } from "#tests/runners/vitest/server/shared/experience-test-kit.ts";
import { historyOf } from "#tests/runners/vitest/server/shared/goal-history-test-kit.ts";
import {
  addedAt,
  type Morning,
  NOW,
} from "#tests/runners/vitest/server/shared/morning-test-kit.ts";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import {
  checkOffAt,
  taskIdentity,
} from "#tests/runners/vitest/server/shared/stored-check-off-test-kit.ts";
import {
  checkOffDays,
  habitGoalOf,
  morningTasks,
  STREAKS_ADDED,
  streakAt,
  TOKYO,
  TOKYO_MIDNIGHT,
} from "#tests/runners/vitest/server/shared/streak-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { readTasksNow } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { changeTaskAction } from "@/actions/features/passages/task-actions.ts";
import { markHabitDayAction } from "@/actions/features/streaks/streak-actions.ts";
import type { PassageHistoryRequest } from "@/domain/features/passages/task.ts";
import type { MarkChange } from "@/domain/features/streaks/streaks.ts";
import { saveTimeZone } from "@/server/features/accounts/user-writes.ts";
import { changeGoalStatus } from "@/server/features/goals/goal-writes.ts";
import { markHabitDay } from "@/server/features/streaks/streak-writes.ts";
import { STREAK_TABLE_DAYS } from "@/shared/constants/streaks.ts";
import { EARLIEST_DAY, MS_PER_DAY } from "@/shared/constants/time.ts";
import { addDays, localDate } from "@/shared/local-date.ts";

const HUGE_NUMBER = 3_000_000_000;
const SAVED = { kind: "saved", change: expect.any(Object) };
const UNCHANGED = { kind: "saved" };

async function mark(
  { owner, goal, stretch }: Morning,
  change: Omit<MarkChange, "number"> & Partial<MarkChange>,
  now: Date = NOW,
): ReturnType<typeof markHabitDay> {
  const number = stretch.taskNumber ?? 0;
  return await markHabitDay(owner.id, goal.id, { number, ...change }, now);
}

describe("changing a habit's days", () => {
  test("each mark adds a time to its day, and taking one back removes one", async () => {
    const morning = await morningTasks();
    const { owner, goal, stretch } = morning;
    await addedAt(goal, STREAKS_ADDED);
    const { number } = taskIdentity(stretch);
    await checkOffAt(owner, goal, taskIdentity(stretch), {
      at: new Date(NOW.getTime() - MS_PER_DAY),
      timeZone: "UTC",
    });
    const today = localDate(NOW, "UTC");
    const yesterday = addDays(today, -1);
    const earlier = addDays(today, -2);

    await expect(mark(morning, { date: earlier, done: true })).resolves.toStrictEqual(SAVED);
    await expect(mark(morning, { date: earlier, done: true })).resolves.toStrictEqual(SAVED);
    await expect(checkOffDays(owner, goal, number)).resolves.toStrictEqual([
      { date: earlier, times: 2 },
      { date: yesterday, times: 1 },
    ]);

    await expect(mark(morning, { date: earlier, done: false })).resolves.toStrictEqual(SAVED);
    await expect(mark(morning, { date: yesterday, done: false })).resolves.toStrictEqual(SAVED);
    await expect(mark(morning, { date: yesterday, done: false })).resolves.toStrictEqual(UNCHANGED);
    await expect(checkOffDays(owner, goal, number)).resolves.toStrictEqual([
      { date: earlier, times: 1 },
    ]);
  });

  test("every time earns the same experience, on one day or several", async () => {
    const morning = await morningTasks();
    const { owner } = morning;
    const today = localDate(new Date(), "UTC");
    const totals = [(await readExperience(owner.id)).experience];
    for (const date of [today, today, addDays(today, -1)]) {
      await mark(morning, { date, done: true }, new Date());
      totals.push((await readExperience(owner.id)).experience);
    }
    const gains = totals.slice(1).map((total, place) => total - (totals[place] ?? 0));

    expect(gains[0]).toBeGreaterThan(0);
    expect(new Set(gains).size).toBe(1);
  });

  test("a day shown as today keeps its date across the owner's midnight", async () => {
    const morning = await morningTasks();
    const { owner, goal } = morning;
    await saveTimeZone(owner.id, TOKYO);
    const before = new Date(TOKYO_MIDNIGHT.getTime() - 1);
    const rendered = await habitGoalOf(owner, goal, before);
    requireTestCondition(rendered !== undefined, "Missing habit");

    await expect(
      mark(morning, { date: rendered.today, done: true }, TOKYO_MIDNIGHT),
    ).resolves.toMatchObject({ kind: "saved" });
    await expect(streakAt(owner, goal, TOKYO_MIDNIGHT)).resolves.toMatchObject({
      today: addDays(rendered.today, 1),
      dates: [rendered.today],
      done: false,
    });
  });

  test.for([
    { day: "today", daysAgo: 0 },
    { day: "an earlier day", daysAgo: 2 },
  ])("each time on $day has its own Undo", async ({ daysAgo }) => {
    const { owner, goal, stretch, passageId } = await morningTasks();
    const { number } = taskIdentity(stretch);
    await signIn(owner);
    const now = new Date();
    const date = addDays(localDate(now, "UTC"), -daysAgo);
    const square = { goalId: goal.id, date, number, done: true };
    async function markOnce(): Promise<PassageHistoryRequest> {
      const marked = await markHabitDayAction(square);
      requireTestCondition(
        marked.kind === "saved" && marked.historyRequest !== undefined,
        "Missing check-off Undo",
      );
      return marked.historyRequest;
    }

    const first = await markOnce();
    const second = await markOnce();

    expect(first).toMatchObject({ goalId: goal.id, passageId, change: { kind: "undo" } });
    await expect(checkOffDays(owner, goal, number, now)).resolves.toStrictEqual([
      { date, times: 2 },
    ]);
    await expect(readTasksNow(owner.id, goal.id, passageId)).resolves.toMatchObject([
      { id: stretch.id, checkedOff: daysAgo === 0 },
    ]);

    await expect(changeTaskAction(second)).resolves.toMatchObject({ kind: "saved" });
    await expect(checkOffDays(owner, goal, number, now)).resolves.toStrictEqual([
      { date, times: 1 },
    ]);
    await expect(changeTaskAction(first)).resolves.toMatchObject({ kind: "saved" });
    await expect(checkOffDays(owner, goal, number, now)).resolves.toStrictEqual([]);
  });

  test("taking a time back from a day without one changes nothing, and an unknown number is refused", async () => {
    const { owner, goal, stretch } = await morningTasks();
    await signIn(owner);
    const date = localDate(new Date(), "UTC");
    const square = { goalId: goal.id, date, number: taskIdentity(stretch).number, done: false };

    await expect(markHabitDayAction(square)).resolves.toStrictEqual({ kind: "saved" });
    await expect(markHabitDayAction({ ...square, number: HUGE_NUMBER })).resolves.toStrictEqual({
      kind: "problem",
      text: t("passages.changeProblems.invalid"),
    });
  });

  test("a day before the habit was added can be marked", async () => {
    const morning = await morningTasks();
    const { owner, goal, stretch } = morning;
    await addedAt(goal, NOW);
    const earlier = addDays(localDate(NOW, "UTC"), -2);

    await expect(mark(morning, { date: earlier, done: true })).resolves.toStrictEqual(SAVED);
    await expect(checkOffDays(owner, goal, taskIdentity(stretch).number)).resolves.toStrictEqual([
      { date: earlier, times: 1 },
    ]);
  });

  test("a mark is refused for a future date, a date before the earliest, a one-off task, a deleted goal or a stranger", async () => {
    const morning = await morningTasks();
    const { owner, goal, stretch, water } = morning;
    const stranger = await testUser();
    await addedAt(goal, STREAKS_ADDED);
    await checkOffAt(owner, goal, taskIdentity(stretch), { at: NOW, timeZone: "UTC" });
    const today = localDate(NOW, "UTC");
    const yesterday = { date: addDays(today, -1), done: true };

    await expect(
      Promise.all([
        mark(morning, { date: addDays(today, 1), done: true }),
        mark(morning, { date: addDays(EARLIEST_DAY, -1), done: true }),
        mark(morning, { ...yesterday, number: taskIdentity(water).number }),
        mark({ ...morning, owner: stranger }, yesterday),
      ]),
    ).resolves.toStrictEqual([
      { kind: "out-of-range" },
      { kind: "out-of-range" },
      { kind: "missing" },
      { kind: "missing" },
    ]);

    await changeGoalStatus(owner.id, goal.id, "deleted");

    await expect(mark(morning, yesterday)).resolves.toStrictEqual({ kind: "inactive" });

    await changeGoalStatus(owner.id, goal.id, "active");

    await expect(checkOffDays(owner, goal, taskIdentity(stretch).number)).resolves.toStrictEqual([
      { date: today, times: 1 },
    ]);
  });

  test("a day that the widget no longer shows can be marked and taken back", async () => {
    const morning = await morningTasks();
    const { owner, goal } = morning;
    await addedAt(goal, STREAKS_ADDED);
    const old = addDays(localDate(NOW, "UTC"), -10 * STREAK_TABLE_DAYS);

    await expect(mark(morning, { date: old, done: true })).resolves.toStrictEqual(SAVED);
    await expect(historyOf(owner.id, goal.id)).resolves.toMatchObject({
      habits: [{ days: [{ date: old, times: 1 }] }],
    });

    await expect(mark(morning, { date: old, done: false })).resolves.toStrictEqual(SAVED);
    await expect(historyOf(owner.id, goal.id)).resolves.toMatchObject({ habits: [{ days: [] }] });
  });

  test("the last day that can be marked is today in the owner's time zone", async () => {
    const morning = await morningTasks();
    const { owner } = morning;
    await saveTimeZone(owner.id, TOKYO);
    const tomorrow = { date: localDate(TOKYO_MIDNIGHT, TOKYO), done: true };
    const before = new Date(TOKYO_MIDNIGHT.getTime() - 1);

    await expect(mark(morning, tomorrow, before)).resolves.toStrictEqual({ kind: "out-of-range" });
    await expect(mark(morning, tomorrow, TOKYO_MIDNIGHT)).resolves.toStrictEqual(SAVED);
  });

  test("a habit for the week keeps the exact day it was done", async () => {
    const morning = await morningTasks("weekly");
    const { owner, goal } = morning;
    await addedAt(goal, STREAKS_ADDED);
    const today = localDate(NOW, "UTC");
    const yesterday = addDays(today, -1);

    await mark(morning, { date: yesterday, done: true });

    await expect(streakAt(owner, goal, NOW)).resolves.toStrictEqual({
      today,
      dates: [yesterday],
      done: true,
    });
  });
});
