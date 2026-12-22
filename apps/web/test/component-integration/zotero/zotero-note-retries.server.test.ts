// Notes on Zotero references that wait past a sync, against the test
// database and the run's fake Zotero (test/support/zotero/fake-zotero.ts):
// written while it ran, or left waiting when it failed partway.
import { describe, expect, test, vi } from "vitest";
import { markZoteroReference } from "@/server/db/features/zotero/zotero-reference-writes.ts";
import { getDb } from "@/server/db/shared/client.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import {
  failZoteroAfter,
  holdZoteroItems,
  recoverZotero,
  releaseZoteroItems,
  zoteroItemsHeld,
  zoteroTagWrites,
} from "../../support/zotero/fake-zotero-kit.ts";
import {
  fakeZoteroOrigin,
  zoteroGrimoire,
  zoteroPassageOf,
} from "../../support/zotero/zotero-test-kit.ts";
import {
  notesOn,
  noteWrites,
  referenceBy,
  sync,
  TWO_BOOKS,
  writeNote,
} from "./zotero-sync-test-kit.ts";

describe("use_case_note_zotero_reference: a later sync", () => {
  test("a note added while Sync reads the collection waits for the next Sync", async () => {
    const owner = await testUser();
    const quest = await zoteroGrimoire(owner, {
      items: TWO_BOOKS,
      write: true,
    });
    const origin = fakeZoteroOrigin();
    const { zoteroUserId } = quest.account;

    await holdZoteroItems(origin, zoteroUserId);
    const running = sync(quest);
    await zoteroItemsHeld(origin, zoteroUserId);

    await expect(
      writeNote(owner, quest, { author: "Austen" }, "Added during Sync"),
    ).resolves.toBe("saved");

    await releaseZoteroItems(origin, zoteroUserId);

    await expect(running).resolves.toBe("synced");

    const after = await zoteroPassageOf(owner, quest);

    expect(referenceBy(after, "Austen").notes).toMatchObject([
      { text: "Added during Sync", waiting: true },
    ]);
    expect(after.pending).toBe(1);
    await expect(noteWrites(quest)).resolves.toStrictEqual([]);

    await expect(sync(quest)).resolves.toBe("synced");
    await expect(noteWrites(quest)).resolves.toMatchObject([
      { parentItem: quest.itemKeys[0], note: "<p>Added during Sync</p>" },
    ]);
  });

  test("retry after a partial sync sends only the waiting note", async () => {
    const owner = await testUser();
    const quest = await zoteroGrimoire(owner, {
      items: TWO_BOOKS,
      write: true,
    });
    const origin = fakeZoteroOrigin();
    const { zoteroUserId } = quest.account;
    await writeNote(owner, quest, { author: "Austen" }, "Austen note");
    await writeNote(owner, quest, { author: "Zola" }, "Zola note");
    const before = await zoteroPassageOf(owner, quest);
    await failZoteroAfter(origin, zoteroUserId, 1);

    await expect(sync(quest)).resolves.toBe("zotero-unavailable");

    const failed = await zoteroPassageOf(owner, quest);
    const [sent] = await noteWrites(quest);

    expect(failed.lastSync).toMatchObject({
      kind: "failed",
      notesSent: 1,
      waiting: 1,
    });
    expect(failed.syncedAt).toStrictEqual(before.syncedAt);

    const notes = failed.references.flatMap((reference) => reference.notes);
    const confirmed = notes.find(({ waiting }) => !waiting);
    requireTestCondition(confirmed !== undefined, "One note was confirmed");

    expect(notes.map(({ waiting }) => waiting).sort()).toStrictEqual([
      false,
      true,
    ]);
    expect(sent?.note).toBe(`<p>${confirmed.text}</p>`);

    await recoverZotero(origin, zoteroUserId);

    await expect(sync(quest)).resolves.toBe("synced");

    const retried = await zoteroPassageOf(owner, quest);

    expect(retried.lastSync).toMatchObject({
      kind: "synced",
      notesSent: 1,
      waiting: 0,
    });
    await expect(sync(quest)).resolves.toBe("synced");
    expect(
      (await noteWrites(quest)).map(({ note }) => note).sort(),
    ).toStrictEqual(["<p>Austen note</p>", "<p>Zola note</p>"]);
  });

  test("a failed local refresh keeps the checkmark and note Zotero accepted", async () => {
    const owner = await testUser();
    const quest = await zoteroGrimoire(owner, {
      items: TWO_BOOKS,
      tag: "Read",
    });
    const { id: referenceId } = referenceBy(
      await zoteroPassageOf(owner, quest),
      "Austen",
    );

    await expect(
      markZoteroReference(
        owner.id,
        {
          questId: quest.questId,
          listId: quest.listId,
          referenceId,
        },
        true,
      ),
    ).resolves.toBe("saved");

    const origin = fakeZoteroOrigin();
    const { zoteroUserId } = quest.account;
    await writeNote(owner, quest, { author: "Austen" }, "Accepted in Zotero");
    const before = await zoteroPassageOf(owner, quest);

    await holdZoteroItems(origin, zoteroUserId);
    const running = sync(quest);
    await zoteroItemsHeld(origin, zoteroUserId);
    const db = getDb();
    const transaction = db.transaction.bind(db);
    const failedRefresh = vi
      .spyOn(db, "transaction")
      .mockImplementationOnce((work) =>
        transaction(async (tx) => {
          await work(tx);
          throw new Error("Injected refresh transaction failure");
        }),
      );
    try {
      await Promise.all([
        expect(running).rejects.toMatchObject({
          cause: { message: "Injected refresh transaction failure" },
        }),
        releaseZoteroItems(origin, zoteroUserId),
      ]);
    } finally {
      failedRefresh.mockRestore();
    }
    const failed = await zoteroPassageOf(owner, quest);

    expect(failed.syncedAt).toStrictEqual(before.syncedAt);
    expect(failed.lastSync).toMatchObject({
      kind: "failed",
      sent: 1,
      notesSent: 1,
      waiting: 0,
    });
    expect(referenceBy(failed, "Austen")).toMatchObject({
      checked: true,
      pending: undefined,
    });
    await expect(notesOn(quest, "Austen")).resolves.toMatchObject([
      { text: "Accepted in Zotero", waiting: false },
    ]);

    await expect(sync(quest)).resolves.toBe("synced");
    await expect(noteWrites(quest)).resolves.toHaveLength(1);
    await expect(zoteroTagWrites(origin, zoteroUserId)).resolves.toHaveLength(
      1,
    );
  });
});
