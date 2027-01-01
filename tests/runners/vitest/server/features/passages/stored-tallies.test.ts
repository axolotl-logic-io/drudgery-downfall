import { sql } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { readInbox } from "#tests/runners/vitest/server/shared/home-reads-test-kit.ts";
import { redirectOf } from "#tests/runners/vitest/server/shared/navigation-test-kit.ts";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { readPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { listQuickAddGoalsAction } from "@/actions/features/quick-add/quick-add-actions.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import { PASSAGE_ID, type PassageId } from "@/domain/features/passages/passage.ts";
import { TASK_ID, type TaskId } from "@/domain/features/passages/task.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import { searchGoals } from "@/server/features/goals/goal-search-reads.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { goalRoute } from "@/web/features/goals/goal-route.tsx";

interface StoredTally {
  readonly owner: User;
  readonly goalId: GoalId;
  readonly passageId: PassageId;
  readonly tallyId: TaskId;
}

/** A signed-in person's goal, with a tally that an earlier release stored. */
async function storedTally(): Promise<StoredTally> {
  const owner = await testUser();
  const { id: goalId } = await testData(owner).goal();
  const passageId = PASSAGE_ID.parse(crypto.randomUUID());
  const tallyId = TASK_ID.parse(crypto.randomUUID());
  await getDb().execute(
    sql`insert into passages (id, goal_id, position, type) values (${passageId}, ${goalId}, 9, 'tally')`,
  );
  await getDb().execute(
    sql`insert into tasks (id, goal_id, passage_id, position, text) values (${tallyId}, ${goalId}, ${passageId}, 0, 'Pages read')`,
  );
  await signIn(owner);
  return { owner, goalId, passageId, tallyId };
}

describe("a tally from an earlier release", () => {
  test("shows nowhere", async () => {
    const { owner, goalId } = await storedTally();

    expect((await readPassages(owner.id, goalId)).map(({ type }) => type)).toStrictEqual([
      "habit",
      "task",
    ]);
    await expect(readInbox(owner.id)).resolves.toStrictEqual([]);
    await expect(searchGoals(owner.id, "pages")).resolves.toMatchObject({ passages: [] });
    await expect(listQuickAddGoalsAction()).resolves.toMatchObject({
      goals: [{ passages: [{ type: "habit" }, { type: "task" }] }],
    });
  });

  test("can't be changed", async () => {
    const { owner, goalId, passageId, tallyId } = await storedTally();

    await expect(
      writePassageContents(owner.id, goalId, passageId, { kind: "remove", id: tallyId }),
    ).resolves.toStrictEqual({ kind: "missing" });
    await expect(
      writePassageContents(owner.id, goalId, passageId, { kind: "add", text: "Laps swum" }),
    ).resolves.toStrictEqual({ kind: "missing" });
  });

  test("leads from its own address, and its collection's, to the goal", async () => {
    const { goalId, passageId, tallyId } = await storedTally();

    for (const part of [passageId, tallyId]) {
      await expect(redirectOf(() => goalRoute({ goalId, part, query: {} }))).resolves.toBe(
        goalPath(goalId),
      );
    }
  });
});
