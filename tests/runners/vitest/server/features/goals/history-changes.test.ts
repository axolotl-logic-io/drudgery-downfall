import { and, eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { historyOf } from "#tests/runners/vitest/server/shared/goal-history-test-kit.ts";
import { expiredReads } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import {
  checkOffAt,
  taskIdentity,
} from "#tests/runners/vitest/server/shared/stored-check-off-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { addInvitee, addRemovedMember, sharedGoal } from "#tests/shared/stored-members-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { startingPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { setFinishDayAction } from "@/actions/features/passages/finish-day-actions.ts";
import { changeTaskAction } from "@/actions/features/passages/task-actions.ts";
import { markHabitDayAction } from "@/actions/features/streaks/streak-actions.ts";
import { setTallyDayAction } from "@/actions/features/tallies/tally-actions.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { Goal } from "@/domain/features/goals/goal.ts";
import type { GoalHistory } from "@/domain/features/goals/goal-history.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { Tally } from "@/domain/features/tallies/tally.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { events } from "@/server/shared/db/tables/events.ts";

const LONG_AGO = { at: new Date("2024-05-06T12:00:00Z"), timeZone: "UTC" };
const LONG_AGO_DAY = "2024-05-06";
const OLD_DAY = "2024-03-02";

interface PastGoal {
  readonly owner: User;
  readonly member: User;
  readonly goal: Goal;
  readonly tasksId: PassageId;
  readonly habit: Task;
  readonly done: Task;
  readonly tally: Tally;
}

/** A shared goal whose owner finished a task long ago. */
async function pastGoal(): Promise<PastGoal> {
  const shared = await sharedGoal();
  const { owner, goal } = shared;
  const data = testData(owner);
  const { tasks, tallies } = await startingPassages(owner.id, goal.id);
  const habit = await data.task(goal, "Stretch", "daily");
  const done = await data.task(goal, "Find a map");
  await checkOffAt(owner, goal, taskIdentity(done), LONG_AGO);
  await writePassageContents(owner.id, goal.id, tallies.id, { kind: "add", text: "Pages" });
  const [tally] = (await historyOf(owner.id, goal.id)).tallies;
  requireTestCondition(tally !== undefined, "The tally was not saved");
  return { ...shared, tasksId: tasks.id, habit, done, tally };
}

interface Change {
  readonly change: string;
  readonly run: (past: PastGoal) => Promise<unknown>;
  readonly shows: Partial<Record<keyof GoalHistory, unknown>>;
}

const CHANGES: readonly Change[] = [
  {
    change: "a habit marked on an old day",
    run: ({ goal, habit }) =>
      markHabitDayAction({
        goalId: goal.id,
        number: taskIdentity(habit).number,
        date: OLD_DAY,
        done: true,
      }),
    shows: { habits: [{ days: [{ date: OLD_DAY, times: 1 }] }] },
  },
  {
    change: "a tally set for an old day",
    run: ({ goal, tally }) =>
      setTallyDayAction({ goalId: goal.id, id: tally.id, date: OLD_DAY, total: "12" }),
    shows: { tallies: [{ days: [{ date: OLD_DAY, total: "12.000000" }] }] },
  },
  {
    change: "another finish day",
    run: ({ goal, tasksId, done }) =>
      setFinishDayAction({ goalId: goal.id, passageId: tasksId, id: done.id, date: OLD_DAY }),
    shows: { finished: [{ finishedOn: OLD_DAY }] },
  },
  {
    change: "a finished task put back",
    run: ({ goal, tasksId, done }) =>
      changeTaskAction({
        goalId: goal.id,
        passageId: tasksId,
        change: { kind: "check", id: done.id, checkedOff: false },
      }),
    shows: { finished: [] },
  },
];

describe("a change to a goal's history", () => {
  test.for(CHANGES)("$change by a member shows to everyone", async ({ run, shows }) => {
    const past = await pastGoal();
    const { owner, member, goal } = past;
    await signIn(member);

    await expect(
      expiredReads(
        async () => {
          await expect(run(past)).resolves.toMatchObject({ kind: "saved" });
        },
        () => historyOf(owner.id, goal.id),
        () => historyOf(member.id, goal.id),
      ),
    ).resolves.toStrictEqual([true, true]);
    await expect(historyOf(owner.id, goal.id)).resolves.toMatchObject(shows);
    await expect(historyOf(member.id, goal.id)).resolves.toMatchObject(shows);
  });

  test.for(CHANGES)("$change is refused to people outside the goal", async ({ run }) => {
    const past = await pastGoal();
    const { owner, goal } = past;
    const [invitee, removed, stranger] = await Promise.all([testUser(), testUser(), testUser()]);
    await addInvitee(owner, goal.id, invitee);
    await addRemovedMember(owner, goal.id, removed);
    const before = await historyOf(owner.id, goal.id);

    for (const outsider of [invitee, removed, stranger]) {
      await signIn(outsider);

      await expect(run(past)).resolves.toMatchObject({ kind: "problem" });
    }

    await expect(historyOf(owner.id, goal.id)).resolves.toStrictEqual(before);
  });

  test("a task finished before the site kept its check-off or its day can be put back", async () => {
    const { owner, member, goal, tasksId, done } = await pastGoal();
    await getDb()
      .delete(events)
      .where(and(eq(events.userId, owner.id), eq(events.event, "checking-off")));
    await signIn(member);

    await expect(historyOf(owner.id, goal.id)).resolves.toMatchObject({
      finished: [{ finishedOn: LONG_AGO_DAY }],
    });
    await expect(
      changeTaskAction({
        goalId: goal.id,
        passageId: tasksId,
        change: { kind: "check", id: done.id, checkedOff: false },
      }),
    ).resolves.toMatchObject({ kind: "saved" });
    await expect(historyOf(owner.id, goal.id)).resolves.toMatchObject({ finished: [] });
  });
});
