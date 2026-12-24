import { and, eq, sql } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { readExperience } from "#tests/runners/vitest/server/shared/experience-test-kit.ts";
import { readStreakGrimoires } from "#tests/runners/vitest/server/shared/home-reads-test-kit.ts";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import {
  checkedOffMorning,
  NOW,
  recurringTasksOf,
} from "#tests/runners/vitest/server/shared/streak-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { addMember } from "#tests/shared/stored-members-test-kit.ts";
import { readTasksNow } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { changeTaskAction } from "@/actions/features/passages/task-actions.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type { PassageHistoryRequest } from "@/domain/features/passages/task.ts";
import { periodOf } from "@/rules/features/streaks/streaks.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";
import { addDays, localDate } from "@/util/shared/local-date.ts";

// Moves the grimoire's check-offs, and the dates they were saved on, a day
// back, as though midnight had passed since.
async function passMidnight(grimoire: Grimoire): Promise<void> {
  const db = getDb();
  await db
    .update(tasks)
    .set({
      checkedOffOn: sql`${tasks.checkedOffOn} - 1`,
    })
    .where(eq(tasks.grimoireId, grimoire.id));
  await db
    .update(events)
    .set({ gainedAt: sql`${events.gainedAt} - interval '1 day'` })
    .where(
      and(eq(events.grimoireId, grimoire.id), eq(events.event, "checking-off")),
    );
}

// The grimoire's saved check-offs, which outlast a task's cadence.
async function savedCheckOffs(
  grimoire: Grimoire,
): Promise<(typeof events.$inferSelect)[]> {
  return await getDb()
    .select()
    .from(events)
    .where(
      and(eq(events.grimoireId, grimoire.id), eq(events.event, "checking-off")),
    )
    .orderBy(events.id);
}

describe("recurring tasks", () => {
  test("after midnight a recurring task reads unchecked and keeps its experience", async () => {
    const { owner, grimoire, tasksPassage, stretch, water } =
      await checkedOffMorning();

    expect(
      (await readTasksNow(owner.id, grimoire.id, tasksPassage.id)).map(
        ({ text, checkedOff }) => ({ text, checkedOff }),
      ),
    ).toStrictEqual([
      { text: "Stretch", checkedOff: true },
      { text: "Water the plants", checkedOff: true },
    ]);

    const experience = await readExperience(owner.id);

    await passMidnight(grimoire);

    await expect(
      readTasksNow(owner.id, grimoire.id, tasksPassage.id),
    ).resolves.toMatchObject([
      { id: stretch.id, checkedOff: false, recurring: true },
      { id: water.id, checkedOff: true, recurring: false },
    ]);
    await expect(readExperience(owner.id)).resolves.toStrictEqual(experience);

    // Checking it off again counts for today.
    await writePassageContents(owner.id, grimoire.id, tasksPassage.id, {
      kind: "check",
      id: stretch.id,
      checkedOff: true,
    });

    expect(
      (await readTasksNow(owner.id, grimoire.id, tasksPassage.id))[0],
    ).toMatchObject({ checkedOff: true });
  });

  test.for(["weekly", "monthly"] as const)(
    "a %s task stays checked off until its period ends",
    async (cadence) => {
      const { owner, grimoire } = await checkedOffMorning(cadence);
      // The Monday or the 1st this period started on.
      const start = periodOf(localDate(NOW, "UTC"), cadence);
      async function isStillCheckedOffFrom(
        date: string,
      ): Promise<boolean | undefined> {
        await getDb()
          .update(tasks)
          .set({ checkedOffOn: date })
          .where(eq(tasks.grimoireId, grimoire.id));
        const [stretch] = await recurringTasksOf(owner, grimoire, NOW);
        return stretch?.done;
      }

      await expect(isStillCheckedOffFrom(start)).resolves.toBe(true);
      await expect(isStillCheckedOffFrom(addDays(start, -1))).resolves.toBe(
        false,
      );
    },
  );

  test("changing a task's cadence keeps it and its check-off", async () => {
    const { owner, grimoire, tasksPassage, stretch } =
      await checkedOffMorning();
    await writePassageContents(owner.id, grimoire.id, tasksPassage.id, {
      kind: "edit",
      id: stretch.id,
      text: stretch.text,
      cadence: "monthly",
    });

    expect(
      (await readTasksNow(owner.id, grimoire.id, tasksPassage.id))[0],
    ).toMatchObject({ checkedOff: true, recurring: true, cadence: "monthly" });

    await writePassageContents(owner.id, grimoire.id, tasksPassage.id, {
      kind: "edit",
      id: stretch.id,
      text: stretch.text,
      cadence: null,
    });

    expect(
      (await readTasksNow(owner.id, grimoire.id, tasksPassage.id))[0],
    ).toMatchObject({ checkedOff: true, recurring: false });
  });

  test("a shared task edit saves text and cadence together with one undo", async () => {
    const { owner, grimoire, tasksPassage, stretch } =
      await checkedOffMorning();
    const member = await testUser();
    await addMember(owner, grimoire.id, member);
    await signIn(member);
    const target = { grimoireId: grimoire.id, passageId: tasksPassage.id };
    const edit = {
      kind: "edit",
      id: stretch.id,
      text: "Stretch shoulders",
      cadence: "weekly",
    } as const;
    const now = new Date();
    const checkOffs = await savedCheckOffs(grimoire);

    expect(checkOffs).toHaveLength(2);

    await expect(
      changeTaskAction({ ...target, change: { ...edit, text: " " } }),
    ).resolves.toMatchObject({ kind: "problem" });
    await expect(
      readTasksNow(owner.id, grimoire.id, tasksPassage.id),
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

    await expect(recurringTasksOf(owner, grimoire, now)).resolves.toMatchObject(
      [{ text: edit.text, cadence: "weekly", done: true }],
    );

    const undone = await changeTaskAction(historyRequest);
    requireTestCondition(
      undone.kind === "saved" && undone.historyRequest !== undefined,
      "Missing edit Redo",
    );

    await expect(recurringTasksOf(owner, grimoire, now)).resolves.toMatchObject(
      [{ text: "Stretch", cadence: "daily", done: true }],
    );

    await expect(
      changeTaskAction(undone.historyRequest),
    ).resolves.toMatchObject({ kind: "saved" });
    await expect(recurringTasksOf(owner, grimoire, now)).resolves.toMatchObject(
      [{ text: edit.text, cadence: "weekly", done: true }],
    );

    await expect(
      changeTaskAction({
        ...target,
        change: { ...edit, cadence: null },
      }),
    ).resolves.toMatchObject({ kind: "saved" });
    await expect(recurringTasksOf(owner, grimoire, now)).resolves.toStrictEqual(
      [],
    );
    await expect(
      readTasksNow(owner.id, grimoire.id, tasksPassage.id),
    ).resolves.toMatchObject([
      { id: stretch.id, text: edit.text, recurring: false, checkedOff: true },
      {},
    ]);
    await expect(savedCheckOffs(grimoire)).resolves.toStrictEqual(checkOffs);
  });
});
