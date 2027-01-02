import { and, eq, sql } from "drizzle-orm";
import { describe, expect, test } from "vitest";

import { readHabitGoals } from "#tests/runners/vitest/server/shared/home-reads-test-kit.ts";
import { NOW } from "#tests/runners/vitest/server/shared/morning-test-kit.ts";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import {
  checkOffAt,
  taskIdentity,
} from "#tests/runners/vitest/server/shared/stored-check-off-test-kit.ts";
import {
  checkedOffMorning,
  habitsOf,
  morningTasks,
} from "#tests/runners/vitest/server/shared/streak-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { addMember } from "#tests/shared/stored-members-test-kit.ts";
import { onceA } from "#tests/shared/test-database/data-test-kit.ts";
import { readTasksNow } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { changeTaskAction } from "@/actions/features/passages/task-actions.ts";
import type { Goal } from "@/domain/features/goals/goal.ts";
import type { PassageHistoryRequest } from "@/domain/features/passages/task.ts";
import { addPeriods } from "@/rules/features/streaks/streaks.ts";
import { readActivityNow } from "@/server/features/health/health-reads.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";
import { localDate, startOfDate } from "@/shared/local-date.ts";

async function passMidnight(goal: Goal): Promise<void> {
  const db = getDb();
  await db
    .update(tasks)
    .set({
      checkedOffOn: sql`${tasks.checkedOffOn} - 1`,
    })
    .where(eq(tasks.goalId, goal.id));
  await db
    .update(events)
    .set({ gainedAt: sql`${events.gainedAt} - interval '1 day'` })
    .where(and(eq(events.goalId, goal.id), eq(events.event, "checking-off")));
}

async function savedCheckOffs(goal: Goal): Promise<(typeof events.$inferSelect)[]> {
  return await getDb()
    .select()
    .from(events)
    .where(and(eq(events.goalId, goal.id), eq(events.event, "checking-off")))
    .orderBy(events.id);
}

describe("recurring tasks", () => {
  test("after midnight a recurring task reads unchecked and keeps its gold", async () => {
    const { owner, goal, passageId, tasksId, stretch, water } = await checkedOffMorning();

    expect(
      (await readTasksNow(owner.id, goal.id, passageId)).map(({ text, checkedOff }) => ({
        text,
        checkedOff,
      })),
    ).toStrictEqual([{ text: "Stretch", checkedOff: true }]);

    const { gold } = await readActivityNow(owner.id);

    expect(gold).toBeGreaterThan(0);

    await passMidnight(goal);

    await expect(readTasksNow(owner.id, goal.id, passageId)).resolves.toMatchObject([
      { id: stretch.id, checkedOff: false, recurring: true },
    ]);
    await expect(readTasksNow(owner.id, goal.id, tasksId)).resolves.toMatchObject([
      { id: water.id, checkedOff: true, recurring: false },
    ]);
    await expect(readActivityNow(owner.id)).resolves.toMatchObject({ gold });

    await writePassageContents(owner.id, goal.id, passageId, {
      kind: "check",
      id: stretch.id,
      checkedOff: true,
    });

    expect((await readTasksNow(owner.id, goal.id, passageId))[0]).toMatchObject({
      checkedOff: true,
    });
  });

  test.for(["weekly", "monthly"] as const)(
    "a %s habit stays checked off until its period ends",
    async (cadence) => {
      const { owner, goal, stretch } = await morningTasks(cadence);
      await checkOffAt(owner, goal, taskIdentity(stretch), { at: NOW, timeZone: "UTC" });
      const next = startOfDate(addPeriods(localDate(NOW, "UTC"), cadence, 1), "UTC");

      await expect(habitsOf(owner, goal, new Date(next.getTime() - 1))).resolves.toMatchObject([
        { checkedOff: true, timesInPeriod: 1 },
      ]);
      await expect(habitsOf(owner, goal, next)).resolves.toMatchObject([
        { checkedOff: false, timesInPeriod: 0 },
      ]);
    },
  );

  test("a shared task edit saves text and schedule together with one undo", async () => {
    const { owner, goal, passageId, tasksId, stretch } = await checkedOffMorning();
    const member = await testUser();
    await addMember(owner, goal.id, member);
    await signIn(member);
    const target = { goalId: goal.id, passageId };
    const edit = {
      kind: "edit",
      id: stretch.id,
      text: "Stretch shoulders",
      schedule: onceA("weekly"),
    } as const;
    const now = new Date();
    const checkOffs = await savedCheckOffs(goal);

    expect(checkOffs).toHaveLength(2);

    await expect(
      changeTaskAction({ ...target, change: { ...edit, text: " " } }),
    ).resolves.toMatchObject({ kind: "problem" });
    await expect(readTasksNow(owner.id, goal.id, passageId)).resolves.toMatchObject([
      { text: "Stretch", cadence: "daily" },
    ]);

    let historyRequest: PassageHistoryRequest | undefined;

    await expect(
      doesWriteExpireRead(
        () => readHabitGoals(owner.id),
        async () => {
          const saved = await changeTaskAction({ ...target, change: edit });
          requireTestCondition(saved.kind === "saved", "Edit was refused");
          requireTestCondition(saved.historyRequest !== undefined, "Missing edit Undo");
          ({ historyRequest } = saved);
        },
      ),
    ).resolves.toBe(true);

    requireTestCondition(historyRequest !== undefined, "Missing edit Undo");

    await expect(habitsOf(owner, goal, now)).resolves.toMatchObject([
      { text: edit.text, cadence: "weekly", checkedOff: true },
    ]);

    await expect(changeTaskAction(historyRequest)).resolves.toStrictEqual({
      kind: "saved",
    });

    await expect(habitsOf(owner, goal, now)).resolves.toMatchObject([
      { text: "Stretch", cadence: "daily", checkedOff: true },
    ]);

    await expect(
      changeTaskAction({
        ...target,
        change: { kind: "move", id: stretch.id, destination: tasksId },
      }),
    ).resolves.toMatchObject({ kind: "saved" });
    await expect(habitsOf(owner, goal, now)).resolves.toStrictEqual([]);
    await expect(readTasksNow(owner.id, goal.id, tasksId)).resolves.toMatchObject([
      { text: "Water the plants" },
      { id: stretch.id, text: "Stretch", recurring: false, checkedOff: true },
    ]);
    await expect(savedCheckOffs(goal)).resolves.toStrictEqual(checkOffs);
  });
});
