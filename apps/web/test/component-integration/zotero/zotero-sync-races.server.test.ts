// Syncs and moves that meet other changes at the same time, against the test
// database and the run's fake Zotero (test/support/zotero/fake-zotero.ts).
import { and, eq, sql } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { getDb, type Transaction } from "@/server/shared/db/client.ts";
import { grimoireMembers } from "@/server/shared/db/tables/grimoire-members.ts";
import { zoteroPassages } from "@/server/shared/db/tables/zotero.ts";
import { writeWhileHeld } from "../../support/test-database/lock-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import { steerZotero } from "../../support/zotero/fake-zotero-kit.ts";
import {
  bookBib,
  type ZoteroGrimoire,
  zoteroGrimoire,
  zoteroPassageOf,
} from "../../support/zotero/zotero-test-kit.ts";
import {
  authorsOf,
  heldSync,
  mark,
  move,
  referenceBy,
  saved,
  sharedZoteroGrimoire,
  sync,
  TWO_BOOKS,
} from "./zotero-sync-test-kit.ts";

async function authorsIn(quest: ZoteroGrimoire): Promise<string[]> {
  return authorsOf((await zoteroPassageOf(quest.owner, quest)).references);
}

function addBook(quest: ZoteroGrimoire, author: string): Promise<string> {
  return steerZotero(quest.username, {
    kind: "add-item",
    item: {
      bib: bookBib(author, "Collected Works"),
      collections: [quest.collectionKey],
    },
  });
}

async function holdPassage(
  tx: Transaction,
  { listId }: ZoteroGrimoire,
): Promise<void> {
  await tx
    .select({ id: zoteroPassages.listId })
    .from(zoteroPassages)
    .where(eq(zoteroPassages.listId, listId))
    .for("update");
}

describe("use_case_sync_zotero_list_passage: at the same time", () => {
  test("a second sync waits its turn until the first has held the list too long", async () => {
    const quest = await zoteroGrimoire(await testUser(), { items: TWO_BOOKS });
    const { running, release } = await heldSync(quest);

    await expect(sync(quest)).resolves.toBe("already-syncing");

    await getDb()
      .update(zoteroPassages)
      .set({ syncStartedAt: sql`now() - interval '6 minutes'` })
      .where(eq(zoteroPassages.listId, quest.listId));
    await addBook(quest, "Baldwin, James");

    await expect(sync(quest)).resolves.toBe("synced");

    // The first sync finds one more book, and leaves the newer result.
    await addBook(quest, "Morrison, Toni");
    await release();

    await expect(running).resolves.toBe("already-syncing");
    await expect(authorsIn(quest)).resolves.toStrictEqual([
      "Austen",
      "Baldwin",
      "Zola",
    ]);
    await expect(sync(quest)).resolves.toBe("synced");
    await expect(authorsIn(quest)).resolves.toStrictEqual([
      "Austen",
      "Baldwin",
      "Morrison",
      "Zola",
    ]);
  });

  test("a move and a mark made while a sync saves its result both stay", async () => {
    const quest = await zoteroGrimoire(await testUser(), {
      items: TWO_BOOKS,
      checkable: true,
    });
    const { owner } = quest;
    const austen = await referenceBy(quest, "Austen");
    const zola = await referenceBy(quest, "Zola");
    const { running, release } = await heldSync(quest);

    await expect(
      writeWhileHeld(
        async (tx, startWrites) => {
          await holdPassage(tx, quest);
          await startWrites();
          await expect(mark(owner, quest, zola, true)).resolves.toBe("saved");
        },
        async () => {
          await release();
          return await running;
        },
        () => move(owner, quest, zola, austen),
      ),
    ).resolves.toStrictEqual([saved("synced"), saved("saved")]);
    await expect(authorsIn(quest)).resolves.toStrictEqual(["Zola", "Austen"]);
    expect((await referenceBy(quest, "Zola")).checked).toBe(true);
  });

  test("a member removed while their move waits moves nothing", async () => {
    const { quest, member } = await sharedZoteroGrimoire({ items: TWO_BOOKS });
    const { questId } = quest;
    const austen = await referenceBy(quest, "Austen");
    const zola = await referenceBy(quest, "Zola");

    await expect(
      writeWhileHeld(
        async (tx, startWrites) => {
          await holdPassage(tx, quest);
          await startWrites();
          await tx
            .delete(grimoireMembers)
            .where(
              and(
                eq(grimoireMembers.questId, questId),
                eq(grimoireMembers.userId, member.id),
              ),
            );
        },
        () => move(member, quest, zola, austen),
      ),
    ).resolves.toStrictEqual([saved("missing")]);
    await expect(authorsIn(quest)).resolves.toStrictEqual(["Austen", "Zola"]);
  });
});
