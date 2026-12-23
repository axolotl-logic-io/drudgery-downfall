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
} from "../../support/zotero/zotero-test-kit.ts";
import {
  authorsIn,
  heldSync,
  mark,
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
      .set({ syncStartedAt: sql`now() - interval '6 minutes'` })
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

  test("a move and a mark made while a sync saves its result both stay", async () => {
    const grimoire = await zoteroGrimoire(await testUser(), {
      items: TWO_BOOKS,
      checkable: true,
    });
    const { owner } = grimoire;
    const austen = await referenceBy(grimoire, "Austen");
    const zola = await referenceBy(grimoire, "Zola");
    const { running, release } = await heldSync(grimoire);

    await expect(
      writeWhileHeld(
        async (tx, startWrites) => {
          await holdPassage(tx, grimoire);
          await startWrites();
          await expect(mark(owner, grimoire, zola, true)).resolves.toBe(
            "saved",
          );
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
