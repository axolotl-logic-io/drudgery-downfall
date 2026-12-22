// What Sync brings from a Zotero List passage's collection, against the test
// database and the run's fake Zotero (test/support/zotero/fake-zotero.ts):
// its works and names, what went from it, and what a failed sync keeps.
import { describe, expect, test } from "vitest";
import { saveZoteroPassageSettings } from "@/server/db/features/zotero/zotero-settings-writes.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import {
  addZoteroItem,
  editZoteroItem,
  failZoteroAfter,
  recoverZotero,
  renameZoteroCollection,
} from "../../support/zotero/fake-zotero-kit.ts";
import {
  bookBib,
  fakeZoteroOrigin,
  zoteroGrimoire,
  zoteroPassageOf,
} from "../../support/zotero/zotero-test-kit.ts";
import { doesWriteExpireRead } from "../test-database/read-cache-test-kit.ts";
import {
  citedParagraph,
  entriesOf,
  mark,
  READ,
  referenceBy,
  sync,
  THREE_BOOKS,
  tagsOf,
} from "./zotero-sync-test-kit.ts";

describe("use_case_sync_zotero_list_passage", () => {
  test("a sync keeps the list name when the collection's new name is taken", async () => {
    const owner = await testUser();
    const quest = await zoteroGrimoire(owner, { items: [] });
    await renameZoteroCollection(
      fakeZoteroOrigin(),
      quest.account.zoteroUserId,
      quest.collectionKey,
      "Tasks",
    );

    await expect(sync(quest)).resolves.toBe("synced");

    const list = await zoteroPassageOf(owner, quest);

    expect(list.collectionName).toBe("Tasks");
    expect(list.list.name).toBe("Reading");
  });

  test("a sync picks up additions, edits, removals and renames", async () => {
    expect.hasAssertions();

    const owner = await testUser();
    const importedAt = new Date("2026-11-20T09:00:00Z");
    const syncedAt = new Date("2026-11-20T10:00:00Z");
    const quest = await zoteroGrimoire(owner, {
      items: THREE_BOOKS,
      now: () => importedAt,
    });
    const origin = fakeZoteroOrigin();
    const { zoteroUserId } = quest.account;
    const [, austen, morrison] = quest.itemKeys;
    const before = await zoteroPassageOf(owner, quest);

    expect(before.syncedAt).toStrictEqual(importedAt);

    const emma = referenceBy(before, "Austen");
    const beloved = referenceBy(before, "Morrison");
    const readEssay = await citedParagraph(quest, [
      { id: emma.id, ownText: null },
      { id: emma.id, ownText: "Austen 112" },
      { id: beloved.id, ownText: "Morrison 12" },
    ]);

    expect((await readEssay())?.current?.citations).toStrictEqual(
      expect.arrayContaining([
        expect.objectContaining({ text: "Austen", referenceId: emma.id }),
        expect.objectContaining({
          text: "Morrison 12",
          referenceId: beloved.id,
        }),
      ]),
    );

    await addZoteroItem(origin, zoteroUserId, {
      collections: [quest.collectionKey],
      bib: bookBib("Baldwin, James", "Giovanni's Room"),
    });
    // Two distinct items with the same citation each appear.
    await addZoteroItem(origin, zoteroUserId, {
      collections: [quest.collectionKey],
      bib: bookBib("Baldwin, James", "Giovanni's Room"),
    });
    await editZoteroItem(origin, zoteroUserId, austen ?? "", {
      bib: bookBib("Austen, Jane", "Emma: A Novel"),
      citation: "(<i>Emma</i> &amp; Austen (ed.))",
    });
    await editZoteroItem(origin, zoteroUserId, morrison ?? "", {
      collections: [],
    });
    await renameZoteroCollection(
      origin,
      zoteroUserId,
      quest.collectionKey,
      "Reading list",
    );

    await expect(
      doesWriteExpireRead(readEssay, async () => {
        await expect(sync(quest, () => syncedAt)).resolves.toBe("synced");
      }),
    ).resolves.toBe(true);

    const essay = await readEssay();
    const refreshed = "Emma & Austen (ed.)";

    expect(
      essay?.collections.flatMap(({ references }) => references),
    ).toContainEqual(
      expect.objectContaining({ id: emma.id, defaultText: refreshed }),
    );
    expect(essay?.current?.citations).toStrictEqual(
      expect.arrayContaining([
        expect.objectContaining({
          text: refreshed,
          defaultText: refreshed,
          referenceId: emma.id,
        }),
        expect.objectContaining({
          text: "Austen 112",
          defaultText: refreshed,
          referenceId: emma.id,
        }),
        expect.objectContaining({
          text: "Morrison 12",
          entry: beloved.entry,
          referenceId: null,
        }),
      ]),
    );

    const after = await zoteroPassageOf(owner, quest);

    expect(entriesOf(after)).toStrictEqual([
      "Austen, Jane. Emma: A Novel. Example Press, 2020.",
      "Baldwin, James. Giovanni's Room. Example Press, 2020.",
      "Baldwin, James. Giovanni's Room. Example Press, 2020.",
      "Zola, Émile. Germinal. Example Press, 2020.",
    ]);
    // The retitled work keeps its identity.
    expect(referenceBy(after, "Austen").id).toBe(emma.id);
    expect(new Set(after.references.map(({ id }) => id)).size).toBe(
      after.references.length,
    );
    expect(after.list.name).toBe("Reading list");
    expect(after.collectionName).toBe("Reading list");
    expect(after.lastSync).toMatchObject({
      kind: "synced",
      sent: 0,
      skipped: [],
      waiting: 0,
    });
    expect(after.syncedAt).toStrictEqual(syncedAt);

    // A custom name stays through later renames.
    await expect(
      saveZoteroPassageSettings(
        owner.id,
        { questId: quest.questId, listId: quest.listId },
        { name: "Thesis sources", checkmarkTag: undefined },
      ),
    ).resolves.toBe("saved");

    await renameZoteroCollection(
      origin,
      zoteroUserId,
      quest.collectionKey,
      "Old reading",
    );

    await expect(sync(quest)).resolves.toBe("synced");

    const renamed = await zoteroPassageOf(owner, quest);

    expect(renamed.list.name).toBe("Thesis sources");
    expect(renamed.collectionName).toBe("Old reading");
  });

  test("an item that left the collection is skipped and left alone", async () => {
    const owner = await testUser();
    const quest = await zoteroGrimoire(owner, {
      items: [
        { bib: bookBib("Austen, Jane", "Emma") },
        { bib: bookBib("Zola, Émile", "Germinal") },
      ],
      tag: READ,
    });
    const [austen = ""] = quest.itemKeys;
    const zotero = await zoteroPassageOf(owner, quest);
    await mark(owner, quest, referenceBy(zotero, "Austen").id, true);
    await editZoteroItem(
      fakeZoteroOrigin(),
      quest.account.zoteroUserId,
      austen,
      {
        collections: [],
      },
    );

    await expect(sync(quest)).resolves.toBe("synced");
    await expect(tagsOf(quest, austen)).resolves.toStrictEqual([]);

    const after = await zoteroPassageOf(owner, quest);

    expect(entriesOf(after)).toStrictEqual([
      "Zola, Émile. Germinal. Example Press, 2020.",
    ]);
    expect(after.lastSync).toMatchObject({
      kind: "synced",
      sent: 0,
      skipped: [
        { key: austen, text: "Austen, Jane. Emma. Example Press, 2020." },
      ],
    });
  });

  test("a failed sync keeps the references and tells sent from waiting", async () => {
    const owner = await testUser();
    const quest = await zoteroGrimoire(owner, {
      items: [
        { bib: bookBib("Austen, Jane", "Emma") },
        { bib: bookBib("Zola, Émile", "Germinal") },
      ],
      tag: READ,
    });
    const origin = fakeZoteroOrigin();
    const { zoteroUserId } = quest.account;
    const zotero = await zoteroPassageOf(owner, quest);
    await mark(owner, quest, referenceBy(zotero, "Austen").id, true);
    await mark(owner, quest, referenceBy(zotero, "Zola").id, true);
    await addZoteroItem(origin, zoteroUserId, {
      collections: [quest.collectionKey],
      bib: bookBib("Baldwin, James", "Giovanni's Room"),
    });
    await failZoteroAfter(origin, zoteroUserId, 1);

    await expect(sync(quest)).resolves.toBe("zotero-unavailable");

    const failed = await zoteroPassageOf(owner, quest);

    expect(entriesOf(failed)).toStrictEqual(entriesOf(zotero));
    expect(failed.syncedAt).toStrictEqual(zotero.syncedAt);
    expect(failed.lastSync).toMatchObject({
      kind: "failed",
      problem: "zotero-unavailable",
      sent: 1,
      waiting: 1,
    });
    expect(referenceBy(failed, "Austen")).toMatchObject({
      checked: true,
      pending: undefined,
    });
    expect(referenceBy(failed, "Zola").pending).toBe(true);
    expect(failed.unavailable).toBeUndefined();
    expect(failed.markable).toBe(true);

    // Sync again sends the rest once Zotero answers.
    await recoverZotero(origin, zoteroUserId);

    await expect(sync(quest)).resolves.toBe("synced");

    const after = await zoteroPassageOf(owner, quest);

    expect(after.pending).toBe(0);
    expect(after.references).toHaveLength(zotero.references.length + 1);
    expect(after.lastSync).toMatchObject({ kind: "synced", sent: 1 });
  });
});
