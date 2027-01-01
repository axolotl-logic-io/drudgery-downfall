import { and, eq, sql } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { writeWhileHeld } from "#tests/runners/vitest/server/shared/lock-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { steerZotero } from "#tests/shared/zotero/fake-zotero-test-kit.ts";
import {
  bookBib,
  type ZoteroGoal,
  zoteroGoal,
  zoteroPassageOf,
} from "#tests/shared/zotero/zotero-test-kit.ts";
import { removeZoteroPassage } from "@/server/features/zotero/zotero-passage-writes.ts";
import { getDb, type Transaction } from "@/server/shared/db/client.ts";
import { goalMembers } from "@/server/shared/db/tables/goal-members.ts";
import { zoteroPassages } from "@/server/shared/db/tables/zotero.ts";
import {
  authorsIn,
  citedParagraph,
  editReference,
  heldSync,
  move,
  referenceBy,
  saved,
  sharedZoteroGoal,
  sync,
  TWO_BOOKS,
} from "./zotero-sync-test-kit.ts";

function addBook(goal: ZoteroGoal, author: string): Promise<string> {
  return steerZotero(goal.username, {
    kind: "add-item",
    item: {
      bib: bookBib(author, "Collected Works"),
      collections: [goal.collectionKey],
    },
  });
}

async function holdPassage(tx: Transaction, { passageId }: ZoteroGoal): Promise<void> {
  await tx
    .select({ id: zoteroPassages.passageId })
    .from(zoteroPassages)
    .where(eq(zoteroPassages.passageId, passageId))
    .for("update");
}

describe("syncs and changes to a Zotero List passage at the same time", () => {
  test("a second sync waits its turn until the first has held the passage too long", async () => {
    const goal = await zoteroGoal(await testUser(), {
      items: TWO_BOOKS,
    });
    const { running, release } = await heldSync(goal);

    await expect(sync(goal)).resolves.toStrictEqual({ kind: "already-syncing" });

    await getDb()
      .update(zoteroPassages)
      .set({ syncStartedAt: sql`now() - interval '2 minutes'` })
      .where(eq(zoteroPassages.passageId, goal.passageId));
    await addBook(goal, "Baldwin, James");

    await expect(sync(goal)).resolves.toStrictEqual({ kind: "saved" });

    await addBook(goal, "Morrison, Toni");
    await release();

    await expect(running).resolves.toStrictEqual({ kind: "already-syncing" });
    await expect(authorsIn(goal)).resolves.toStrictEqual(["Austen", "Baldwin", "Zola"]);
    await expect(sync(goal)).resolves.toStrictEqual({ kind: "saved" });
    await expect(authorsIn(goal)).resolves.toStrictEqual(["Austen", "Baldwin", "Morrison", "Zola"]);
  });

  test("a work that leaves the collection between two pages takes no other work with it", async () => {
    const firstPage = Array.from({ length: 100 }, (_, index) => ({
      bib: bookBib("Dickens, Charles", `Volume ${index + 1}`),
    }));
    const goal = await zoteroGoal(await testUser(), {
      items: firstPage,
      checkable: true,
    });
    const { owner, username } = goal;
    const [leaving = ""] = goal.itemKeys;
    await addBook(goal, "Zola, Émile");
    await sync(goal);
    const zola = await referenceBy(goal, "Zola");
    await editReference(owner, goal, zola, { checked: true });
    const readEssay = await citedParagraph(goal, [{ id: zola.id, ownText: null }]);

    await steerZotero(username, {
      kind: "edit-item",
      itemKey: leaving,
      edit: { tags: ["read"] },
    });

    const { running, release } = await heldSync(goal, 1);
    await steerZotero(username, {
      kind: "edit-item",
      itemKey: leaving,
      edit: { collections: [] },
    });
    await release();

    await expect(running).resolves.toStrictEqual({ kind: "saved" });
    await expect(referenceBy(goal, "Zola")).resolves.toStrictEqual({
      ...zola,
      checked: true,
    });
    expect((await readEssay())?.current?.citations).toMatchObject([{ referenceId: zola.id }]);
    expect((await zoteroPassageOf(owner, goal)).references).toHaveLength(firstPage.length);
  });

  test("a sync says that its passage is gone when the owner removed it meanwhile", async () => {
    const goal = await zoteroGoal(await testUser(), {
      items: TWO_BOOKS,
    });
    const { owner, goalId, passageId } = goal;
    const { running, release } = await heldSync(goal);
    await removeZoteroPassage(owner.id, goalId, passageId);
    await release();

    await expect(running).resolves.toStrictEqual({ kind: "missing" });
  });

  test("a move and a mark made while a sync saves its result both stay", async () => {
    const goal = await zoteroGoal(await testUser(), {
      items: TWO_BOOKS,
      checkable: true,
    });
    const { owner } = goal;
    const austen = await referenceBy(goal, "Austen");
    const zola = await referenceBy(goal, "Zola");
    await steerZotero(goal.username, {
      kind: "edit-item",
      itemKey: goal.itemKeys[1] ?? "",
      edit: { bib: bookBib("Zola, Émile", "Nana") },
    });
    const { running, release } = await heldSync(goal);

    await expect(
      writeWhileHeld(
        async (tx, startWrites) => {
          await holdPassage(tx, goal);
          await startWrites();
          await expect(editReference(owner, goal, zola, { checked: true })).resolves.toStrictEqual({
            kind: "saved",
          });
        },
        async () => {
          await release();
          return await running;
        },
        () => move(owner, goal, zola, austen),
      ),
    ).resolves.toStrictEqual([saved({ kind: "saved" }), saved({ kind: "saved" })]);
    await expect(authorsIn(goal)).resolves.toStrictEqual(["Zola", "Austen"]);
    expect((await referenceBy(goal, "Zola")).checked).toBe(true);
  });

  test("a member removed while their move waits moves nothing", async () => {
    const { goal, member } = await sharedZoteroGoal({
      items: TWO_BOOKS,
    });
    const { goalId } = goal;
    const austen = await referenceBy(goal, "Austen");
    const zola = await referenceBy(goal, "Zola");

    await expect(
      writeWhileHeld(
        async (tx, startWrites) => {
          await holdPassage(tx, goal);
          await startWrites();
          await tx
            .delete(goalMembers)
            .where(and(eq(goalMembers.goalId, goalId), eq(goalMembers.userId, member.id)));
        },
        () => move(member, goal, zola, austen),
      ),
    ).resolves.toStrictEqual([saved({ kind: "missing" })]);
    await expect(authorsIn(goal)).resolves.toStrictEqual(["Austen", "Zola"]);
  });
});
