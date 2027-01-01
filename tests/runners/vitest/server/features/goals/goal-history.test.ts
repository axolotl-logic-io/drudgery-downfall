import { describe, expect, test } from "vitest";
import { savedParagraph } from "#tests/runners/vitest/server/shared/essay-test-kit.ts";
import { redirectOf } from "#tests/runners/vitest/server/shared/navigation-test-kit.ts";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { testData, testEssay } from "#tests/shared/test-database/data-test-kit.ts";
import { startingPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import type { GoalHistory } from "@/domain/features/goals/goal-history.ts";
import type { GoalId, UserId } from "@/domain/shared/ids.ts";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";
import { readGoalPage } from "@/server/features/goals/goal-page-reads.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { writeTallyDay } from "@/server/features/tallies/tally-writes.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { goalRoute } from "@/web/features/goals/goal-route.tsx";

async function historyOf(user: UserId, goalId: GoalId): Promise<GoalHistory> {
  const page = await readGoalPage(user, goalId, { section: "history", citing: false });
  requireTestCondition(page?.section.kind === "history", "The goal has no history");
  return page.section.history;
}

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
