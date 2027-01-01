import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { savedParagraph } from "#tests/runners/vitest/server/shared/essay-test-kit.ts";
import { historyOf } from "#tests/runners/vitest/server/shared/goal-history-test-kit.ts";
import { redirectOf } from "#tests/runners/vitest/server/shared/navigation-test-kit.ts";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import {
  checkOffAt,
  taskIdentity,
} from "#tests/runners/vitest/server/shared/stored-check-off-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { sharedGoal } from "#tests/shared/stored-members-test-kit.ts";
import { testData, testEssay } from "#tests/shared/test-database/data-test-kit.ts";
import { startingPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { bookBib, zoteroGoal } from "#tests/shared/zotero/zotero-test-kit.ts";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { writeTallyDay } from "@/server/features/tallies/tally-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { tasks as taskTable } from "@/server/shared/db/tables/passages.ts";
import { zoteroReferences } from "@/server/shared/db/tables/zotero.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { goalRoute } from "@/web/features/goals/goal-route.tsx";

const NOON = new Date("2026-02-03T12:00:00Z");
const NOON_DAY = "2026-02-03";

describe("a goal's history", () => {
  test("has what was done for each of its parts", async () => {
    const owner = await testUser();
    const data = testData(owner);
    const goal = await data.goal();
    const { habits, tasks, tallies } = await startingPassages(owner.id, goal.id);
    const habit = await data.task(goal, "Stretch", "daily");
    const done = await data.task(goal, "Find a map");
    await data.task(goal, "Still open");
    await writePassageContents(owner.id, goal.id, habits.id, {
      kind: "check",
      id: habit.id,
      checkedOff: true,
    });
    await writePassageContents(owner.id, goal.id, tasks.id, {
      kind: "check",
      id: done.id,
      checkedOff: true,
    });
    await writePassageContents(owner.id, goal.id, tallies.id, { kind: "add", text: "Pages" });
    const [tally] = (await historyOf(owner.id, goal.id)).tallies;
    requireTestCondition(tally !== undefined, "The tally was not saved");
    await writeTallyDay(owner.id, goal.id, { kind: "increment", id: tally.id, amount: "4" });
    const essay = await testEssay(owner.id, goal.id, "River towns");
    savedParagraph(
      await saveParagraph(owner.id, essay, { place: { kind: "end" }, text: "Water rose a foot." }),
    );

    const history = await historyOf(owner.id, goal.id);

    const { today } = history;
    expect(history).toMatchObject({
      goalId: goal.id,
      habits: [
        {
          habit: { id: habit.id },
          since: today,
          days: [{ date: today }],
          earlier: { before: today, length: 0 },
        },
      ],
      tallies: [{ text: "Pages", days: [{ date: today, total: "4.000000" }] }],
      writing: [{ passage: { id: essay.essayId }, days: [{ date: today, total: "4" }] }],
      finished: [{ id: done.id, passageId: tasks.id, text: "Find a map", finishedOn: today }],
    });
  });

  test("is empty for a new goal", async () => {
    const owner = await testUser();
    const goal = await testData(owner).goal();

    await expect(historyOf(owner.id, goal.id)).resolves.toStrictEqual({
      goalId: goal.id,
      today: expect.any(String),
      habits: [],
      tallies: [],
      writing: [],
      finished: [],
    });
  });

  test("has what every member did, for every member", async () => {
    const { owner, member, goal } = await sharedGoal();
    const data = testData(owner);
    const [habit, errand] = [
      await data.task(goal, "Stretch", "daily"),
      await data.task(goal, "Find a map"),
    ];
    const moment = { at: NOON, timeZone: "UTC" };
    await checkOffAt(member, goal, taskIdentity(habit), moment);
    await checkOffAt(owner, goal, taskIdentity(habit), moment);
    await checkOffAt(member, goal, taskIdentity(errand), moment);

    for (const { id } of [owner, member]) {
      await expect(historyOf(id, goal.id)).resolves.toMatchObject({
        habits: [{ habit: { id: habit.id }, days: [{ date: NOON_DAY, times: 2 }] }],
        finished: [{ id: errand.id, finishedOn: NOON_DAY }],
      });
    }
  });

  test("gives a task without a finish day the day of its check-off, or the day it was added", async () => {
    const owner = await testUser();
    const data = testData(owner);
    const goal = await data.goal();
    const checked = await data.task(goal, "Find a map");
    const unknown = await data.task(goal, "Buy a boat");
    await checkOffAt(owner, goal, taskIdentity(checked), { at: NOON, timeZone: "UTC" });
    await getDb()
      .update(taskTable)
      .set({
        checkedOff: true,
        checkedOffOn: null,
        createdAt: new Date("2026-01-05T12:00:00Z"),
      })
      .where(eq(taskTable.goalId, goal.id));

    await expect(historyOf(owner.id, goal.id)).resolves.toMatchObject({
      finished: [
        { id: checked.id, finishedOn: NOON_DAY },
        { id: unknown.id, finishedOn: "2026-01-05" },
      ],
    });
  });

  test("counts the references of a Zotero List on the day that each was marked", async () => {
    const owner = await testUser();
    const { goalId, passageId } = await zoteroGoal(owner, {
      items: [
        { bib: bookBib("Austen, Jane", "Emma") },
        { bib: bookBib("Zola, Émile", "Germinal") },
        { bib: bookBib("Morrison, Toni", "Beloved") },
      ],
      checkable: true,
    });
    const references = await getDb()
      .select({ id: zoteroReferences.id })
      .from(zoteroReferences)
      .where(eq(zoteroReferences.passageId, passageId));
    for (const { id } of references.slice(1)) {
      await getDb()
        .update(zoteroReferences)
        .set({ checked: true, checkedAt: NOON })
        .where(eq(zoteroReferences.id, id));
    }

    await expect(historyOf(owner.id, goalId)).resolves.toMatchObject({
      writing: [{ passage: { id: passageId }, days: [{ date: NOON_DAY, total: "2" }] }],
    });
  });
});

describe("the address of a collection", () => {
  test("leads to its goal", async () => {
    const owner = await testUser();
    const { id: goalId } = await testData(owner).goal();
    const { habits, tasks, tallies } = await startingPassages(owner.id, goalId);
    await signIn(owner);

    const targets = [habits, tasks, tallies].map(
      async ({ id }) => await redirectOf(() => goalRoute({ goalId, part: id, query: {} })),
    );

    await expect(Promise.all(targets)).resolves.toStrictEqual(
      Array.from({ length: 3 }, () => goalPath(goalId)),
    );
  });
});
