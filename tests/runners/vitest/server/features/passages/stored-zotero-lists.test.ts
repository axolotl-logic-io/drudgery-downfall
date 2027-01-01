import { eq, sql } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { redirectOf } from "#tests/runners/vitest/server/shared/navigation-test-kit.ts";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { testData, testEssay } from "#tests/shared/test-database/data-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import { PASSAGE_ID, type PassageId } from "@/domain/features/passages/passage.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import { moveEssay } from "@/server/features/essays/essay-settings-writes.ts";
import { readGoalIndex } from "@/server/features/goals/goal-index-reads.ts";
import { readGoalPage } from "@/server/features/goals/goal-page-reads.ts";
import { searchGoals } from "@/server/features/goals/goal-search-reads.ts";
import { readHome } from "@/server/features/home/home-reads.ts";
import { changeSnoozes } from "@/server/features/inbox/snooze-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { goalRoute } from "@/web/features/goals/goal-route.tsx";

interface StoredList {
  readonly owner: User;
  readonly goalId: GoalId;
  readonly list: PassageId;
}

/** A signed-in person's goal, with a Zotero List that an earlier release stored last. */
async function storedList(): Promise<StoredList> {
  const owner = await testUser();
  const { id: goalId } = await testData(owner).goal();
  const list = PASSAGE_ID.parse(crypto.randomUUID());
  await getDb().execute(sql`
    insert into passages (id, goal_id, name, type, position, days)
    select ${list}, ${goalId}, 'Reading', 'zotero-collection', max(position) + 1, '{1,2,3,4,5,6,7}'
    from passages where goal_id = ${goalId}
  `);
  await signIn(owner);
  return { owner, goalId, list };
}

describe("a Zotero List that an earlier release stored", () => {
  test("is in nothing that the site shows, and can't be snoozed", async () => {
    const { owner, goalId, list } = await storedList();

    const shown = await Promise.all([
      readGoalPage(owner.id, goalId, { section: "overview" }),
      readGoalPage(owner.id, goalId, { section: "history" }),
      readGoalIndex(owner.id),
      readHome(owner.id),
      searchGoals(owner.id, "reading"),
    ]);

    expect(JSON.stringify(shown)).toContain(goalId);
    expect(JSON.stringify(shown)).not.toContain(list);
    await expect(
      changeSnoozes(owner.id, { kind: "snooze-passage", goalId, id: list, snoozed: true }),
    ).resolves.toStrictEqual({ kind: "missing" });
  });

  test("leads from its old addresses to the goal", async () => {
    const { goalId, list } = await storedList();
    const overview = await goalRoute({ goalId, query: {} });

    await expect(redirectOf(() => goalRoute({ goalId, part: list, query: {} }))).resolves.toBe(
      goalPath(goalId),
    );
    await expect(goalRoute({ goalId, query: { section: "zotero" } })).resolves.toStrictEqual(
      overview,
    );
  });

  test.for<[string, (stored: StoredList) => Promise<PassageId>]>([
    [
      "a new essay",
      async ({ owner, goalId }): Promise<PassageId> =>
        (await testEssay(owner.id, goalId, "Reading")).essayId,
    ],
    [
      "an essay that moves in",
      async ({ owner, goalId }): Promise<PassageId> => {
        const { id: from } = await testData(owner).goal();
        const essay = await testEssay(owner.id, from, "reading");
        await expect(moveEssay(owner.id, essay, goalId)).resolves.toStrictEqual({ kind: "saved" });
        return essay.essayId;
      },
    ],
  ])("gives up its name, and stays stored, for %s", async ([, add]) => {
    const stored = await storedList();
    const { goalId, list } = stored;

    const essayId = await add(stored);

    const rows = await getDb()
      .select({ id: passages.id, name: passages.name })
      .from(passages)
      .where(eq(passages.goalId, goalId))
      .orderBy(passages.position);

    expect(rows.slice(-2)).toStrictEqual([
      { id: list, name: `Reading ${list}` },
      { id: essayId, name: expect.stringMatching(/^reading$/iu) },
    ]);
  });
});
