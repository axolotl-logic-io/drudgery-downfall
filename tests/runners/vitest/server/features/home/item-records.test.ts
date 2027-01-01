import { describe, expect, test } from "vitest";
import { readItemRecords } from "#tests/runners/vitest/server/shared/home-reads-test-kit.ts";
import { addedAt, NOW } from "#tests/runners/vitest/server/shared/morning-test-kit.ts";
import {
  checkOffAt,
  taskIdentity,
} from "#tests/runners/vitest/server/shared/stored-check-off-test-kit.ts";
import { morningTasks } from "#tests/runners/vitest/server/shared/streak-test-kit.ts";
import { addMember } from "#tests/shared/stored-members-test-kit.ts";
import { testEssay } from "#tests/shared/test-database/data-test-kit.ts";
import { readGoalTallies } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { zoteroGoal } from "#tests/shared/zotero/zotero-test-kit.ts";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";
import { changeGoalStatus } from "@/server/features/goals/goal-writes.ts";
import { writeTallyDay } from "@/server/features/tallies/tally-writes.ts";
import { HISTORY_DAYS } from "@/shared/constants/streaks.ts";
import { MS_PER_DAY } from "@/shared/constants/time.ts";
import { addDays } from "@/shared/local-date.ts";
import { increment, writing } from "../tallies/tally-test-kit.ts";
import { editReference, referenceBy, TWO_BOOKS } from "../zotero/zotero-sync-test-kit.ts";

const LONG_AGO = new Date("2024-01-01T12:00:00Z");

function daysAgo(days: number): { readonly at: Date; readonly timeZone: string } {
  return { at: new Date(NOW.getTime() - days * MS_PER_DAY), timeZone: "UTC" };
}

describe("the days an item has activity", () => {
  test("a habit has each day it was done, how many times, and who did it doesn't matter", async () => {
    const { owner, goal, stretch } = await morningTasks("weekly");
    const member = await testUser();
    await addMember(owner, goal.id, member);
    await addedAt(goal, LONG_AGO);
    const habit = taskIdentity(stretch);
    await checkOffAt(
      owner,
      goal,
      habit,
      daysAgo(HISTORY_DAYS + 1),
      daysAgo(HISTORY_DAYS),
      daysAgo(8),
      daysAgo(1),
      daysAgo(1),
    );
    await checkOffAt(member, goal, habit, daysAgo(1), daysAgo(0));

    const records = [
      { id: stretch.id, ages: [0, 1, 8, HISTORY_DAYS], times: [1, 3, 1, 1], total: null },
    ];

    await expect(readItemRecords(owner.id, NOW)).resolves.toStrictEqual(records);
    await expect(readItemRecords(member.id, NOW)).resolves.toStrictEqual(records);
    await expect(readItemRecords((await testUser()).id, NOW)).resolves.toStrictEqual([]);

    await changeGoalStatus(owner.id, goal.id, "completed");

    await expect(readItemRecords(owner.id, NOW)).resolves.toStrictEqual([]);
  });

  test("a one-off task has none", async () => {
    const { owner, goal, water } = await morningTasks();
    await checkOffAt(owner, goal, taskIdentity(water), daysAgo(0));

    await expect(readItemRecords(owner.id, NOW)).resolves.toStrictEqual([]);
  });

  test("a tally has the days with a total above 0", async () => {
    const { owner, goal, words } = await writing();
    const today = (await readGoalTallies(owner.id, goal.id))?.today ?? "";
    await increment(owner.id, goal.id, words.id, "500");
    for (const [days, total] of [
      [1, "0"],
      [2, "20.5"],
    ] as const) {
      await writeTallyDay(owner.id, goal.id, {
        kind: "set",
        id: words.id,
        date: addDays(today, -days),
        total,
      });
    }

    const [record] = await readItemRecords(owner.id);

    expect(record).toMatchObject({ id: words.id, ages: [0, 2], times: [1, 1] });
    expect(Number(record?.total)).toBe(520.5);
  });

  test("an essay has the days it gained words", async () => {
    const { owner, goal } = await morningTasks();
    const essay = await testEssay(owner.id, goal.id, "Rivers");
    for (const days of [3, 0]) {
      await saveParagraph(
        owner.id,
        essay,
        { place: { kind: "end" }, text: "The river rose." },
        daysAgo(days).at,
      );
    }

    await expect(readItemRecords(owner.id, NOW)).resolves.toStrictEqual([
      { id: essay.essayId, ages: [0, 3], times: [1, 1], total: "6" },
    ]);
  });

  test("a Zotero list has the days references were marked", async () => {
    const owner = await testUser();
    const goal = await zoteroGoal(owner, { items: TWO_BOOKS, checkable: true });
    for (const author of ["Austen", "Zola"]) {
      await editReference(owner, goal, await referenceBy(goal, author), { checked: true });
    }

    await expect(readItemRecords(owner.id)).resolves.toStrictEqual([
      { id: goal.passageId, ages: [0], times: [1], total: "2" },
    ]);

    await editReference(owner, goal, await referenceBy(goal, "Zola"), { checked: false });

    await expect(readItemRecords(owner.id)).resolves.toMatchObject([{ total: "1" }]);
  });
});
