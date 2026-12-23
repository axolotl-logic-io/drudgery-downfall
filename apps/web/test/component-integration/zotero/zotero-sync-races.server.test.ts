// Syncs that meet other changes at the same time, against the test
// database and the run's fake Zotero (test/support/zotero/fake-zotero.ts):
// another sync, a note or a move here, and a deletion in Zotero. A note also
// meets the removal of what it belongs to.
import { eq, sql } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import type { ZoteroReferenceId } from "@/domain/features/zotero/zotero.ts";
import { saveZoteroNote } from "@/server/features/zotero/zotero-note-writes.ts";
import { removeZoteroPassage } from "@/server/features/zotero/zotero-passage-writes.ts";
import { moveZoteroReference } from "@/server/features/zotero/zotero-reference-moves.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import {
  zoteroNotes,
  zoteroPassages,
  zoteroReferences,
} from "@/server/shared/db/tables/zotero.ts";
import { writeWhileHeld } from "../../support/test-database/lock-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import {
  addZoteroItem,
  addZoteroNote,
  deleteZoteroItem,
  holdZoteroItems,
  releaseZoteroItems,
  zoteroItemsHeld,
} from "../../support/zotero/fake-zotero-kit.ts";
import {
  bookBib,
  fakeZoteroOrigin,
  type ZoteroGrimoire,
  zoteroGrimoire,
  zoteroPassageOf,
} from "../../support/zotero/zotero-test-kit.ts";
import {
  authorsOf,
  mark,
  meetZoteroRequest,
  notesOn,
  READ,
  referenceBy,
  sync,
  TWO_BOOKS,
} from "./zotero-sync-test-kit.ts";

const COLLECTION_NOTES = /\/collections\/[^/]+\/items\?.*itemType=note/u;
const ONE_ITEM = /\/items\/[A-Z0-9]{8}$/u;

// Holds the list's row until each of the writes waits, then lets them go on.
function writeWhileListHeld(
  { listId }: ZoteroGrimoire,
  ...writes: readonly (() => Promise<string>)[]
): ReturnType<typeof writeWhileHeld> {
  return writeWhileHeld(
    async (tx, startWrites) => {
      await tx
        .select({ id: zoteroPassages.listId })
        .from(zoteroPassages)
        .where(eq(zoteroPassages.listId, listId))
        .for("update");
      await startWrites();
    },
    ...writes,
  );
}

// Holds the reference until each of the writes waits, then lets them go on.
function writeWhileReferenceHeld(
  referenceId: ZoteroReferenceId,
  ...writes: readonly (() => Promise<string>)[]
): ReturnType<typeof writeWhileHeld> {
  return writeWhileHeld(
    async (tx, startWrites) => {
      await tx
        .select({ id: zoteroReferences.id })
        .from(zoteroReferences)
        .where(eq(zoteroReferences.id, referenceId))
        .for("update");
      await startWrites();
    },
    ...writes,
  );
}

// Each of the list's note rows with the transaction that last wrote it.
function noteVersions(quest: ZoteroGrimoire): Promise<unknown[]> {
  return getDb()
    .select({ id: zoteroNotes.id, writtenIn: sql<string>`xmin::text` })
    .from(zoteroNotes)
    .where(eq(zoteroNotes.listId, quest.listId))
    .orderBy(zoteroNotes.id);
}

describe("use_case_sync_zotero_list_passage: at the same time", () => {
  test("a sync that another one overtook leaves the newer result", async () => {
    const owner = await testUser();
    const quest = await zoteroGrimoire(owner, { items: TWO_BOOKS });

    const overtaken = await meetZoteroRequest(
      ["GET", COLLECTION_NOTES],
      async (send) => {
        // The first sync has read the items, and its time is up.
        await getDb()
          .update(zoteroPassages)
          .set({ syncStartedAt: sql`now() - interval '6 minutes'` })
          .where(eq(zoteroPassages.listId, quest.listId));
        await addZoteroItem(fakeZoteroOrigin(), quest.account.zoteroUserId, {
          collections: [quest.collectionKey],
          bib: bookBib("Baldwin, James", "Giovanni's Room"),
        });
        await expect(sync(quest)).resolves.toBe("synced");
        return await send();
      },
      () => sync(quest),
    );

    expect(overtaken).toBe("already-syncing");
    expect(
      authorsOf((await zoteroPassageOf(owner, quest)).references),
    ).toStrictEqual(["Austen", "Baldwin", "Zola"]);
    await expect(sync(quest)).resolves.toBe("synced");
  });

  test("a note added while someone moves its reference keeps both changes", async () => {
    const owner = await testUser();
    const quest = await zoteroGrimoire(owner, { items: TWO_BOOKS });
    const { questId, listId } = quest;
    const zotero = await zoteroPassageOf(owner, quest);
    const where = {
      questId,
      listId,
      referenceId: referenceBy(zotero, "Zola").id,
    };

    await expect(
      writeWhileListHeld(
        quest,
        (): Promise<string> =>
          moveZoteroReference(
            owner.id,
            where,
            referenceBy(zotero, "Austen").id,
          ),
        (): Promise<string> => saveZoteroNote(owner.id, where, "Mining"),
      ),
    ).resolves.toStrictEqual([
      { status: "fulfilled", value: "saved" },
      { status: "fulfilled", value: "saved" },
    ]);
    expect(
      authorsOf((await zoteroPassageOf(owner, quest)).references),
    ).toStrictEqual(["Zola", "Austen"]);
    await expect(notesOn(quest, "Zola")).resolves.toMatchObject([
      { text: "Mining", waiting: true },
    ]);
  });

  test("a note added while a sync saves its result waits for the next sync", async () => {
    const owner = await testUser();
    const quest = await zoteroGrimoire(owner, { items: TWO_BOOKS });
    const { questId, listId } = quest;
    const { zoteroUserId } = quest.account;
    const { id: referenceId } = referenceBy(
      await zoteroPassageOf(owner, quest),
      "Zola",
    );
    await holdZoteroItems(fakeZoteroOrigin(), zoteroUserId);
    const running = sync(quest);
    await zoteroItemsHeld(fakeZoteroOrigin(), zoteroUserId);

    await expect(
      writeWhileListHeld(
        quest,
        async (): Promise<string> => {
          await releaseZoteroItems(fakeZoteroOrigin(), zoteroUserId);
          return await running;
        },
        (): Promise<string> =>
          saveZoteroNote(owner.id, { questId, listId, referenceId }, "Mining"),
      ),
    ).resolves.toStrictEqual([
      { status: "fulfilled", value: "synced" },
      { status: "fulfilled", value: "saved" },
    ]);
    await expect(notesOn(quest, "Zola")).resolves.toMatchObject([
      { text: "Mining", waiting: true },
    ]);
  });

  test.each([
    [
      "the list",
      ({ owner, questId, listId }: ZoteroGrimoire): Promise<string> =>
        removeZoteroPassage(owner.id, questId, listId),
    ],
    [
      "their account",
      async ({ owner }: ZoteroGrimoire): Promise<string> => {
        await getDb().delete(users).where(eq(users.id, owner.id));
        return "removed";
      },
    ],
  ])(
    "a note added while its owner removes %s is saved first",
    async (_what, remove) => {
      const owner = await testUser();
      const quest = await zoteroGrimoire(owner, { items: TWO_BOOKS });
      const { questId, listId } = quest;
      const { id: referenceId } = referenceBy(
        await zoteroPassageOf(owner, quest),
        "Zola",
      );

      await expect(
        writeWhileReferenceHeld(
          referenceId,
          (): Promise<string> =>
            saveZoteroNote(
              owner.id,
              { questId, listId, referenceId },
              "Mining",
            ),
          (): Promise<string> => remove(quest),
        ),
      ).resolves.toStrictEqual([
        { status: "fulfilled", value: "saved" },
        { status: "fulfilled", value: "removed" },
      ]);
    },
  );

  test("a work deleted in Zotero just before its checkmark is sent is skipped", async () => {
    const owner = await testUser();
    const quest = await zoteroGrimoire(owner, { items: TWO_BOOKS, tag: READ });
    const [austen = ""] = quest.itemKeys;
    const zotero = await zoteroPassageOf(owner, quest);
    await mark(owner, quest, referenceBy(zotero, "Austen").id, true);
    await mark(owner, quest, referenceBy(zotero, "Zola").id, true);

    await expect(
      meetZoteroRequest(
        ["PATCH", ONE_ITEM],
        async (send) => {
          await deleteZoteroItem(
            fakeZoteroOrigin(),
            quest.account.zoteroUserId,
            austen,
          );
          return await send();
        },
        () => sync(quest),
      ),
    ).resolves.toBe("synced");

    const after = await zoteroPassageOf(owner, quest);

    expect(authorsOf(after.references)).toStrictEqual(["Zola"]);
    expect(after).toMatchObject({
      unavailable: undefined,
      pending: 0,
      lastSync: { kind: "synced", sent: 1, skipped: [{ key: austen }] },
    });
  });

  test("a sync that finds nothing new writes no note again", async () => {
    const owner = await testUser();
    const quest = await zoteroGrimoire(owner, { items: TWO_BOOKS });
    await Promise.all(
      quest.itemKeys.map((itemKey) =>
        addZoteroNote(
          fakeZoteroOrigin(),
          quest.account.zoteroUserId,
          itemKey,
          "<p>Read in Zotero</p>",
        ),
      ),
    );

    await expect(sync(quest)).resolves.toBe("synced");

    const before = await noteVersions(quest);

    expect(before).toHaveLength(2);
    await expect(sync(quest)).resolves.toBe("synced");
    await expect(noteVersions(quest)).resolves.toStrictEqual(before);
  });
});
