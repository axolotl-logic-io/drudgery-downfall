// Recurring tasks, against the test database: a recurring task checked off
// before its period ends in its quest owner's time zone (midnight, or Sunday
// for a weekly one) reads unchecked after it.

import { and, eq, sql } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { changeTaskAction } from "@/actions/features/passages/task-actions.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type { PassageHistoryRequest } from "@/domain/features/passages/task.ts";
import { periodOf } from "@/rules/features/streaks/streaks.ts";
import { saveTimeZone } from "@/server/features/accounts/users-writes.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";
import { addDays, localDate } from "@/util/shared/local-date.ts";
import { addMember } from "../../support/grimoires/grimoire-members-test-kit.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import { checkOffAt } from "../../support/test-database/check-off-test-kit.ts";
import { testDatabaseTime } from "../../support/test-database/clock-test-kit.ts";
import { readExperience } from "../../support/test-database/experience-test-kit.ts";
import { readStreakGrimoires } from "../../support/test-database/home-reads-test-kit.ts";
import { readTasksNow } from "../../support/test-database/page-reads-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import { doesWriteExpireRead } from "../test-database/read-cache-test-kit.ts";
import { signIn } from "../test-database/session-test-kit.ts";
import {
  KIRITIMATI,
  KIRITIMATI_MIDNIGHT,
  morning,
  morningTasks,
  NOW,
  recurringTasksOf,
} from "./streak-test-kit.ts";

// Moves the quest's check-offs, and the dates they were saved on, a day
// back, as though midnight had passed since.
async function passMidnight(quest: Grimoire): Promise<void> {
  const db = getDb();
  await db
    .update(tasks)
    .set({
      checkedOffOn: sql`${tasks.checkedOffOn} - 1`,
    })
    .where(eq(tasks.questId, quest.id));
  await db
    .update(events)
    .set({ gainedAt: sql`${events.gainedAt} - interval '1 day'` })
    .where(and(eq(events.questId, quest.id), eq(events.event, "checking-off")));
}

// The quest's saved check-offs, which outlast a task's cadence.
async function savedCheckOffs(
  quest: Grimoire,
): Promise<(typeof events.$inferSelect)[]> {
  return await getDb()
    .select()
    .from(events)
    .where(and(eq(events.questId, quest.id), eq(events.event, "checking-off")))
    .orderBy(events.id);
}

describe("use_case_recurring_tasks", () => {
  test("after midnight a recurring task reads unchecked and keeps its experience", async () => {
    const { owner, quest, tasksPassage, stretch, water } = await morning();

    expect(
      (await readTasksNow(owner.id, quest.id, tasksPassage.id)).map(
        ({ text, checkedOff }) => ({ text, checkedOff }),
      ),
    ).toStrictEqual([
      { text: "Stretch", checkedOff: true },
      { text: "Water the plants", checkedOff: true },
    ]);

    const experience = await readExperience(owner.id);

    await passMidnight(quest);

    await expect(
      readTasksNow(owner.id, quest.id, tasksPassage.id),
    ).resolves.toMatchObject([
      { id: stretch.id, checkedOff: false, recurring: true },
      { id: water.id, checkedOff: true, recurring: false },
    ]);
    await expect(readExperience(owner.id)).resolves.toStrictEqual(experience);

    // Checking it off again counts for today.
    await writePassageContents(owner.id, quest.id, tasksPassage.id, {
      kind: "check",
      id: stretch.id,
      checkedOff: true,
    });

    expect(
      (await readTasksNow(owner.id, quest.id, tasksPassage.id))[0],
    ).toMatchObject({ checkedOff: true });
  });

  test("midnight comes in the owner's time zone", async () => {
    const { owner, quest, stretch } = await morningTasks();

    await expect(saveTimeZone(owner.id, KIRITIMATI)).resolves.toBe("saved");

    // 22:00 on the 10th in Kiritimati, and 08:00 on the 10th in UTC.
    await checkOffAt(
      owner,
      quest,
      { id: stretch.id, number: stretch.taskNumber ?? 0 },
      { at: new Date("2026-03-10T08:00:00Z"), timeZone: KIRITIMATI },
    );
    async function isCheckedOffAt(now: Date): Promise<boolean | undefined> {
      const [read] = await recurringTasksOf(owner, quest, now);
      return read?.done;
    }

    // Both instants fall on the 10th in UTC.
    await expect(
      isCheckedOffAt(new Date(KIRITIMATI_MIDNIGHT.getTime() - 1)),
    ).resolves.toBe(true);
    await expect(isCheckedOffAt(KIRITIMATI_MIDNIGHT)).resolves.toBe(false);
  });

  test.for(["weekly", "monthly"] as const)(
    "a %s task stays checked off until its period ends",
    async (cadence) => {
      const { owner, quest } = await morning(cadence);
      // The Sunday or the 1st this period started on.
      const start = periodOf(localDate(NOW, "UTC"), cadence);
      async function isStillCheckedOffFrom(
        date: string,
      ): Promise<boolean | undefined> {
        await getDb()
          .update(tasks)
          .set({ checkedOffOn: date })
          .where(eq(tasks.questId, quest.id));
        const [stretch] = await recurringTasksOf(owner, quest, NOW);
        return stretch?.done;
      }

      await expect(isStillCheckedOffFrom(start)).resolves.toBe(true);
      await expect(isStillCheckedOffFrom(addDays(start, -1))).resolves.toBe(
        false,
      );
    },
  );

  test("changing a task's cadence keeps it and its check-off", async () => {
    const { owner, quest, tasksPassage, stretch } = await morning();
    await writePassageContents(owner.id, quest.id, tasksPassage.id, {
      kind: "edit",
      id: stretch.id,
      text: stretch.text,
      cadence: "monthly",
    });

    expect(
      (await readTasksNow(owner.id, quest.id, tasksPassage.id))[0],
    ).toMatchObject({ checkedOff: true, recurring: true, cadence: "monthly" });

    await writePassageContents(owner.id, quest.id, tasksPassage.id, {
      kind: "edit",
      id: stretch.id,
      text: stretch.text,
      cadence: null,
    });

    expect(
      (await readTasksNow(owner.id, quest.id, tasksPassage.id))[0],
    ).toMatchObject({ checkedOff: true, recurring: false });
  });

  test("a shared task edit saves text and cadence together with one undo", async () => {
    const { owner, quest, tasksPassage, stretch } = await morning();
    const member = await testUser();
    await addMember(owner, quest.id, member);
    await signIn(member);
    const target = { questId: quest.id, listId: tasksPassage.id };
    const edit = {
      kind: "edit",
      id: stretch.id,
      text: "Stretch shoulders",
      cadence: "weekly",
    } as const;
    const now = await testDatabaseTime();
    const checkOffs = await savedCheckOffs(quest);

    expect(checkOffs).toHaveLength(2);

    await expect(
      changeTaskAction({ ...target, change: { ...edit, text: " " } }),
    ).resolves.toMatchObject({ kind: "problem" });
    await expect(
      readTasksNow(owner.id, quest.id, tasksPassage.id),
    ).resolves.toMatchObject([{ text: "Stretch", cadence: "daily" }, {}]);

    let historyRequest: PassageHistoryRequest | undefined;

    await expect(
      doesWriteExpireRead(
        () => readStreakGrimoires(owner.id),
        async () => {
          const saved = await changeTaskAction({ ...target, change: edit });
          requireTestCondition(saved.kind === "saved", "Edit was refused");
          requireTestCondition(
            saved.historyRequest !== undefined,
            "Missing edit Undo",
          );
          ({ historyRequest } = saved);
        },
      ),
    ).resolves.toBe(true);

    requireTestCondition(historyRequest !== undefined, "Missing edit Undo");

    await expect(recurringTasksOf(owner, quest, now)).resolves.toMatchObject([
      { text: edit.text, cadence: "weekly", done: true },
    ]);

    const undone = await changeTaskAction(historyRequest);
    requireTestCondition(
      undone.kind === "saved" && undone.historyRequest !== undefined,
      "Missing edit Redo",
    );

    await expect(recurringTasksOf(owner, quest, now)).resolves.toMatchObject([
      { text: "Stretch", cadence: "daily", done: true },
    ]);

    await expect(
      changeTaskAction(undone.historyRequest),
    ).resolves.toMatchObject({ kind: "saved" });
    await expect(recurringTasksOf(owner, quest, now)).resolves.toMatchObject([
      { text: edit.text, cadence: "weekly", done: true },
    ]);

    await expect(
      changeTaskAction({
        ...target,
        change: { ...edit, cadence: null },
      }),
    ).resolves.toMatchObject({ kind: "saved" });
    await expect(recurringTasksOf(owner, quest, now)).resolves.toStrictEqual(
      [],
    );
    await expect(
      readTasksNow(owner.id, quest.id, tasksPassage.id),
    ).resolves.toMatchObject([
      { id: stretch.id, text: edit.text, recurring: false, checkedOff: true },
      {},
    ]);
    await expect(savedCheckOffs(quest)).resolves.toStrictEqual(checkOffs);
  });
});
