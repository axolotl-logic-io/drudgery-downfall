import { sql } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { redirectOf } from "#tests/runners/vitest/server/shared/navigation-test-kit.ts";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { addMember } from "#tests/shared/stored-members-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { goalRoute } from "@/web/features/goals/goal-route.tsx";

interface LabelAddress {
  readonly owner: User;
  readonly goalId: GoalId;
  readonly labelId: string;
}

/** A signed-in person's goal, with a label that an earlier release stored. */
async function storedLabel(): Promise<LabelAddress> {
  const owner = await testUser();
  const { id: goalId } = await testData(owner).goal();
  const labelId = crypto.randomUUID();
  await getDb().execute(
    sql`insert into goal_labels (id, goal_id, name, position) values (${labelId}, ${goalId}, 'Studio', 0)`,
  );
  await signIn(owner);
  return { owner, goalId, labelId };
}

function openPage(goalId: GoalId, part: string): Promise<unknown> {
  return goalRoute({ goalId, part, query: {} });
}

describe("the address that a label had as a list of its own", () => {
  test("leads to its goal", async () => {
    const { goalId, labelId } = await storedLabel();

    await expect(redirectOf(() => openPage(goalId, labelId))).resolves.toBe(goalPath(goalId));
  });

  test("leads a member to the goal too", async () => {
    const { owner, goalId, labelId } = await storedLabel();
    const member = await testUser();
    await addMember(owner, goalId, member);
    await signIn(member);

    await expect(redirectOf(() => openPage(goalId, labelId))).resolves.toBe(goalPath(goalId));
  });

  test("shows the goal itself when no label has it", async () => {
    const { goalId } = await storedLabel();

    await expect(openPage(goalId, crypto.randomUUID())).resolves.toBeDefined();
  });
});
