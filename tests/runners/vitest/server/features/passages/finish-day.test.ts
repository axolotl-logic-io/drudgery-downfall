import { and, eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { readActivity } from "#tests/runners/vitest/server/shared/experience-test-kit.ts";
import { historyOf } from "#tests/runners/vitest/server/shared/goal-history-test-kit.ts";
import {
  MARKED,
  savedAction,
  takeSavedActions,
} from "#tests/runners/vitest/server/shared/saved-actions-test-kit.ts";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { TOKYO, TOKYO_MIDNIGHT } from "#tests/runners/vitest/server/shared/streak-test-kit.ts";
import { sampleTaskId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { sampleMonster } from "#tests/shared/fight-view-test-kit.ts";
import { sentRequest } from "#tests/shared/sent-request.ts";
import { t } from "#tests/shared/site-text.ts";
import { sharedGoal } from "#tests/shared/stored-members-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { daysFromNow } from "#tests/shared/test-database/days-from-now-test-kit.ts";
import { startingPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { seedFight } from "#tests/shared/test-database/stored-fight-test-kit.ts";
import { setFinishDayAction } from "@/actions/features/passages/finish-day-actions.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { Goal } from "@/domain/features/goals/goal.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import { saveTimeZone } from "@/server/features/accounts/user-writes.ts";
import { setFinishDay } from "@/server/features/passages/finish-day-writes.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { tasks as taskTable } from "@/server/shared/db/tables/passages.ts";
import { EARLIEST_DAY } from "@/shared/constants/time.ts";
import { addDays, localDate } from "@/shared/local-date.ts";

const OLD_DAY = "2024-03-02";

interface Finished {
  readonly owner: User;
  readonly member: User;
  readonly goal: Goal;
  readonly tasksId: PassageId;
  readonly habitsId: PassageId;
  readonly task: Task;
  /** The change that checked the task off. */
  readonly version: number;
}

async function check(
  { owner, goal, tasksId, task }: Omit<Finished, "version">,
  isCheckedOff: boolean,
): Promise<number> {
  const written = await writePassageContents(owner.id, goal.id, tasksId, {
    kind: "check",
    id: task.id,
    checkedOff: isCheckedOff,
  });
  requireTestCondition(written.kind === "saved", "The check-off was not saved");
  return written.version;
}

async function finishedTask(): Promise<Finished> {
  const shared = await sharedGoal();
  const { owner, goal } = shared;
  const { tasks, habits } = await startingPassages(owner.id, goal.id);
  const task = await testData(owner).task(goal, "Find a map");
  const found = { ...shared, tasksId: tasks.id, habitsId: habits.id, task };
  return { ...found, version: await check(found, true) };
}

function finishOn(
  { goal, tasksId, task }: Finished,
  user: User,
  date: string,
  {
    id = task.id,
    passageId = tasksId,
    now,
  }: { readonly id?: Task["id"]; readonly passageId?: PassageId; readonly now?: Date } = {},
): ReturnType<typeof setFinishDay> {
  return setFinishDay(user.id, { goalId: goal.id, passageId, id, date }, now);
}

async function finishedOn({ owner, goal }: Finished): Promise<readonly string[]> {
  const { finished } = await historyOf(owner.id, goal.id);
  return finished.map((each) => each.finishedOn);
}

async function checkOffOf({ goal }: Finished): Promise<(typeof events.$inferSelect)[]> {
  return await getDb()
    .select()
    .from(events)
    .where(and(eq(events.goalId, goal.id), eq(events.event, "checking-off")));
}

function undo(
  { owner, goal, tasksId }: Finished,
  version: number,
): ReturnType<typeof writePassageContents> {
  return writePassageContents(owner.id, goal.id, tasksId, { kind: "undo", version });
}

describe("the day a one-off task was finished", () => {
  test("changes with the day of its check-off, which keeps its moment", async () => {
    const found = await finishedTask();
    const [before] = await checkOffOf(found);

    await expect(finishOn(found, found.owner, OLD_DAY)).resolves.toStrictEqual({ kind: "saved" });

    await expect(finishedOn(found)).resolves.toStrictEqual([OLD_DAY]);
    await expect(checkOffOf(found)).resolves.toStrictEqual([{ ...before, checkOffDay: OLD_DAY }]);
  });

  test("can be set for a task without a stored day or check-off", async () => {
    const found = await finishedTask();
    await getDb().delete(events).where(eq(events.goalId, found.goal.id));
    await getDb()
      .update(taskTable)
      .set({ checkedOffOn: null })
      .where(eq(taskTable.id, found.task.id));

    await expect(finishOn(found, found.owner, OLD_DAY)).resolves.toStrictEqual({ kind: "saved" });
    await expect(finishedOn(found)).resolves.toStrictEqual([OLD_DAY]);
  });

  test("stays from the earliest day to today", async () => {
    const found = await finishedTask();
    const { owner } = found;
    const today = localDate(new Date(), "UTC");

    for (const date of [addDays(today, 1), addDays(EARLIEST_DAY, -1), "0000-01-01"]) {
      await expect(finishOn(found, owner, date)).resolves.toStrictEqual({ kind: "out-of-range" });
    }

    await expect(finishedOn(found)).resolves.toStrictEqual([today]);

    for (const date of [EARLIEST_DAY, today]) {
      await expect(finishOn(found, owner, date)).resolves.toStrictEqual({ kind: "saved" });
      await expect(finishedOn(found)).resolves.toStrictEqual([date]);
    }
  });

  test("goes up to today in the owner's time zone, for a member elsewhere too", async () => {
    const found = await finishedTask();
    const { owner, member } = found;
    await saveTimeZone(owner.id, TOKYO);
    const day = localDate(TOKYO_MIDNIGHT, TOKYO);
    const before = new Date(TOKYO_MIDNIGHT.getTime() - 1);

    expect(localDate(TOKYO_MIDNIGHT, "UTC")).not.toBe(day);
    await expect(finishOn(found, member, day, { now: before })).resolves.toStrictEqual({
      kind: "out-of-range",
    });
    await expect(finishOn(found, member, day, { now: TOKYO_MIDNIGHT })).resolves.toStrictEqual({
      kind: "saved",
    });
  });

  test("is refused for a habit, an open task, a missing task and another list's task", async () => {
    const found = await finishedTask();
    const { owner, goal, habitsId } = found;
    const data = testData(owner);
    const habit = await data.task(goal, "Stretch", "daily");
    await writePassageContents(owner.id, goal.id, habitsId, {
      kind: "check",
      id: habit.id,
      checkedOff: true,
    });
    const open = await data.task(goal, "Buy a boat");
    const before = await checkOffOf(found);

    for (const address of [
      { id: habit.id, passageId: habitsId },
      { id: open.id },
      { id: sampleTaskId() },
      { passageId: habitsId },
    ]) {
      await expect(finishOn(found, owner, OLD_DAY, address)).resolves.toStrictEqual({
        kind: "missing",
      });
    }

    await expect(checkOffOf(found)).resolves.toStrictEqual(before);
  });

  test("leaves the Undo of the check-off working", async () => {
    const found = await finishedTask();
    await finishOn(found, found.owner, OLD_DAY);

    await expect(undo(found, found.version)).resolves.toMatchObject({ kind: "saved" });
    await expect(finishedOn(found)).resolves.toStrictEqual([]);
    await expect(checkOffOf(found)).resolves.toStrictEqual([]);
  });

  test("comes back when putting the task back is undone", async () => {
    const found = await finishedTask();
    await finishOn(found, found.owner, OLD_DAY);
    const before = await checkOffOf(found);

    const version = await check(found, false);

    await expect(finishedOn(found)).resolves.toStrictEqual([]);
    await expect(checkOffOf(found)).resolves.toStrictEqual([]);

    await expect(undo(found, version)).resolves.toMatchObject({ kind: "saved" });
    await expect(finishedOn(found)).resolves.toStrictEqual([OLD_DAY]);
    await expect(checkOffOf(found)).resolves.toStrictEqual(before);
  });

  test("is a day of the habit that the task becomes", async () => {
    const found = await finishedTask();
    const { owner, goal, tasksId, habitsId, task } = found;
    await finishOn(found, owner, OLD_DAY);

    await writePassageContents(owner.id, goal.id, tasksId, {
      kind: "move",
      id: task.id,
      destination: habitsId,
    });

    await expect(historyOf(owner.id, goal.id)).resolves.toMatchObject({
      habits: [{ habit: { id: task.id }, days: [{ date: OLD_DAY, times: 1 }] }],
      finished: [],
    });
  });

  test("changes nothing in a fight that the task hit", async () => {
    const found = await finishedTask();
    const { owner, goal } = found;
    await seedFight(owner, sampleMonster("gnome").id, daysFromNow(-1));
    const task = await testData(owner).task(goal, "Buy a boat");
    await check({ ...found, task }, true);
    const now = new Date();
    const before = await readActivity(owner.id, now);

    expect(before.skirmish).toBeDefined();
    await expect(finishOn(found, owner, OLD_DAY, { id: task.id })).resolves.toStrictEqual({
      kind: "saved",
    });
    await expect(readActivity(owner.id, now)).resolves.toStrictEqual(before);
  });
});

describe("changing a finish day", () => {
  test("is recorded, with why it was refused", async () => {
    const found = await finishedTask();
    const { owner, goal, tasksId, task } = found;
    await signIn(owner);
    const request = { goalId: goal.id, passageId: tasksId, id: task.id, date: OLD_DAY };
    const place = { goalId: goal.id, passageId: tasksId };
    const name = "task.change-finish-day";

    await expect(setFinishDayAction(request)).resolves.toStrictEqual({ kind: "saved" });
    await expect(takeSavedActions(owner)).resolves.toStrictEqual([
      savedAction(name, "saved", null, place),
    ]);

    await expect(setFinishDayAction({ ...request, date: "9999-12-31" })).resolves.toStrictEqual({
      kind: "problem",
      text: t("goalHistory.finishDayProblems.out-of-range"),
    });
    await expect(setFinishDayAction({ ...request, id: sampleTaskId() })).resolves.toStrictEqual({
      kind: "problem",
      text: t("goalHistory.finishDayProblems.missing"),
    });
    await expect(
      setFinishDayAction(sentRequest({ ...request, date: MARKED })),
    ).resolves.toStrictEqual({
      kind: "problem",
      text: t("passages.changeProblems.invalid"),
    });
    await expect(takeSavedActions(owner)).resolves.toStrictEqual([
      savedAction(name, "refused", "out-of-range", place),
      savedAction(name, "refused", "missing", place),
      savedAction(name, "refused", "invalid-input", place),
    ]);
  });
});
