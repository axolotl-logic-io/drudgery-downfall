import { and, eq, sql } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { writeWhileHeld } from "#tests/runners/vitest/server/shared/lock-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { steerZotero } from "#tests/shared/zotero/fake-zotero-test-kit.ts";
import {
  bookBib,
  type ZoteroGrimoire,
  zoteroGrimoire,
  zoteroPassageOf,
} from "#tests/shared/zotero/zotero-test-kit.ts";
import { removeZoteroPassage } from "@/server/features/zotero/zotero-passage-writes.ts";
import { getDb, type Transaction } from "@/server/shared/db/client.ts";
import { grimoireMembers } from "@/server/shared/db/tables/grimoire-members.ts";
import { zoteroPassages } from "@/server/shared/db/tables/zotero.ts";
import {
  authorsIn,
  citedParagraph,
  editReference,
  heldSync,
  move,
  referenceBy,
  saved,
  sharedZoteroGrimoire,
  sync,
  TWO_BOOKS,
} from "./zotero-sync-test-kit.ts";

function addBook(grimoire: ZoteroGrimoire, author: string): Promise<string> {
  return steerZotero(grimoire.username, {
    kind: "add-item",
    item: {
      bib: bookBib(author, "Collected Works"),
      collections: [grimoire.collectionKey],
    },
  });
}

async function holdPassage(
  tx: Transaction,
  { passageId }: ZoteroGrimoire,
): Promise<void> {
  await tx
    .select({ id: zoteroPassages.passageId })
    .from(zoteroPassages)
    .where(eq(zoteroPassages.passageId, passageId))
    .for("update");
}

describe("syncs and changes to a Zotero List passage at the same time", () => {
  test("a second sync waits its turn until the first has held the passage too long", async () => {
    const grimoire = await zoteroGrimoire(await testUser(), {
      items: TWO_BOOKS,
    });
    const { running, release } = await heldSync(grimoire);

    await expect(sync(grimoire)).resolves.toBe("already-syncing");

    await getDb()
      .update(zoteroPassages)
      .set({ syncStartedAt: sql`now() - interval '2 minutes'` })
      .where(eq(zoteroPassages.passageId, grimoire.passageId));
    await addBook(grimoire, "Baldwin, James");

    await expect(sync(grimoire)).resolves.toBe("synced");

    // The first sync finds one more book, and leaves the newer result.
    await addBook(grimoire, "Morrison, Toni");
    await release();

    await expect(running).resolves.toBe("already-syncing");
    await expect(authorsIn(grimoire)).resolves.toStrictEqual([
      "Austen",
      "Baldwin",
      "Zola",
    ]);
    await expect(sync(grimoire)).resolves.toBe("synced");
    await expect(authorsIn(grimoire)).resolves.toStrictEqual([
      "Austen",
      "Baldwin",
      "Morrison",
      "Zola",
    ]);
  });

  test("a work that leaves the collection between two pages takes no other work with it", async () => {
    const firstPage = Array.from({ length: 100 }, (_, index) => ({
      bib: bookBib("Dickens, Charles", `Volume ${index + 1}`),
    }));
    const grimoire = await zoteroGrimoire(await testUser(), {
      items: firstPage,
      checkable: true,
    });
    const { owner, username } = grimoire;
    const [leaving = ""] = grimoire.itemKeys;
    await addBook(grimoire, "Zola, Émile");
    await sync(grimoire);
    const zola = await referenceBy(grimoire, "Zola");
    await editReference(owner, grimoire, zola, { checked: true });
    const readEssay = await citedParagraph(grimoire, [
      { id: zola.id, ownText: null },
    ]);

    await steerZotero(username, {
      kind: "edit-item",
      itemKey: leaving,
      edit: { tags: ["read"] },
    });

    // Zola moves from the second page to the first, which the sync has read.
    const { running, release } = await heldSync(grimoire, 1);
    await steerZotero(username, {
      kind: "edit-item",
      itemKey: leaving,
      edit: { collections: [] },
    });
    await release();

    await expect(running).resolves.toBe("synced");
    await expect(referenceBy(grimoire, "Zola")).resolves.toStrictEqual({
      ...zola,
      checked: true,
    });
    expect((await readEssay())?.current?.citations).toMatchObject([
      { referenceId: zola.id },
    ]);
    expect((await zoteroPassageOf(owner, grimoire)).references).toHaveLength(
      firstPage.length,
    );
  });

  test("a sync says that its passage is gone when the owner removed it meanwhile", async () => {
    const grimoire = await zoteroGrimoire(await testUser(), {
      items: TWO_BOOKS,
    });
    const { owner, grimoireId, passageId } = grimoire;
    const { running, release } = await heldSync(grimoire);
    await removeZoteroPassage(owner.id, grimoireId, passageId);
    await release();

    await expect(running).resolves.toBe("missing");
  });

  test("a move and a mark made while a sync saves its result both stay", async () => {
    const grimoire = await zoteroGrimoire(await testUser(), {
      items: TWO_BOOKS,
      checkable: true,
    });
    const { owner } = grimoire;
    const austen = await referenceBy(grimoire, "Austen");
    const zola = await referenceBy(grimoire, "Zola");
    await steerZotero(grimoire.username, {
      kind: "edit-item",
      itemKey: grimoire.itemKeys[1] ?? "",
      edit: { bib: bookBib("Zola, Émile", "Nana") },
    });
    const { running, release } = await heldSync(grimoire);

    await expect(
      writeWhileHeld(
        async (tx, startWrites) => {
          await holdPassage(tx, grimoire);
          await startWrites();
          await expect(
            editReference(owner, grimoire, zola, { checked: true }),
          ).resolves.toBe("saved");
        },
        async () => {
          await release();
          return await running;
        },
        () => move(owner, grimoire, zola, austen),
      ),
    ).resolves.toStrictEqual([saved("synced"), saved("saved")]);
    await expect(authorsIn(grimoire)).resolves.toStrictEqual([
      "Zola",
      "Austen",
    ]);
    expect((await referenceBy(grimoire, "Zola")).checked).toBe(true);
  });

  test("a member removed while their move waits moves nothing", async () => {
    const { grimoire, member } = await sharedZoteroGrimoire({
      items: TWO_BOOKS,
    });
    const { grimoireId } = grimoire;
    const austen = await referenceBy(grimoire, "Austen");
    const zola = await referenceBy(grimoire, "Zola");

    await expect(
      writeWhileHeld(
        async (tx, startWrites) => {
          await holdPassage(tx, grimoire);
          await startWrites();
          await tx
            .delete(grimoireMembers)
            .where(
              and(
                eq(grimoireMembers.grimoireId, grimoireId),
                eq(grimoireMembers.userId, member.id),
              ),
            );
        },
        () => move(member, grimoire, zola, austen),
      ),
    ).resolves.toStrictEqual([saved("missing")]);
    await expect(authorsIn(grimoire)).resolves.toStrictEqual([
      "Austen",
      "Zola",
    ]);
  });
});
