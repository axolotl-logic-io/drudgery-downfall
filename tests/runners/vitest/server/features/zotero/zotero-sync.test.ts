import { describe, expect, test, vi } from "vitest";
import { spyOnErrorLog } from "#tests/runners/vitest/server/shared/error-log-test-kit.ts";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { steerZotero } from "#tests/shared/zotero/fake-zotero-test-kit.ts";
import {
  bookBib,
  zoteroGrimoire,
  zoteroPassageOf,
} from "#tests/shared/zotero/zotero-test-kit.ts";
import { HTTP_STATUS } from "@/constants/shared/http-status.ts";
import { saveZoteroPassageSettings } from "@/server/features/zotero/zotero-settings-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import {
  answerWithTooManyItems,
  authorsOf,
  citedParagraph,
  entriesOf,
  heldSync,
  referenceBy,
  sync,
  THREE_BOOKS,
  TWO_BOOKS,
} from "./zotero-sync-test-kit.ts";

describe("syncing a Zotero List passage", () => {
  test("a sync keeps the passage name when the collection's new name is taken", async () => {
    const owner = await testUser();
    const grimoire = await zoteroGrimoire(owner, { items: [] });
    await steerZotero(grimoire.username, {
      kind: "rename-collection",
      collectionKey: grimoire.collectionKey,
      name: "Tasks",
    });

    await expect(sync(grimoire)).resolves.toBe("synced");

    const passage = await zoteroPassageOf(owner, grimoire);

    expect(passage.collectionName).toBe("Tasks");
    expect(passage.passage.name).toBe("Reading");
  });

  test("a sync picks up additions, edits, removals and renames", async () => {
    const owner = await testUser();
    const importedAt = new Date("2026-11-20T09:00:00Z");
    const syncedAt = new Date("2026-11-20T10:00:00Z");
    const grimoire = await zoteroGrimoire(owner, {
      items: THREE_BOOKS,
      now: () => importedAt,
    });
    const { username, collectionKey } = grimoire;
    const [, austen = "", morrison = ""] = grimoire.itemKeys;
    function rename(name: string): Promise<string> {
      return steerZotero(username, {
        kind: "rename-collection",
        collectionKey,
        name,
      });
    }
    const before = await zoteroPassageOf(owner, grimoire);

    expect(before.syncedAt).toStrictEqual(importedAt);

    const emma = await referenceBy(grimoire, "Austen");
    const beloved = await referenceBy(grimoire, "Morrison");
    const readEssay = await citedParagraph(grimoire, [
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

    // Two distinct items with the same citation each appear.
    const baldwin = {
      bib: bookBib("Baldwin, James", "Giovanni's Room"),
      collections: [collectionKey],
    };
    await steerZotero(username, { kind: "add-item", item: baldwin });
    await steerZotero(username, { kind: "add-item", item: baldwin });
    await steerZotero(username, {
      kind: "edit-item",
      itemKey: austen,
      edit: {
        bib: bookBib("Austen, Jane", "Emma: A Novel"),
        citation: "(<i>Emma</i> &amp; Austen (ed.))",
      },
    });
    await steerZotero(username, {
      kind: "edit-item",
      itemKey: morrison,
      edit: { collections: [] },
    });
    await rename("Reading list");

    await expect(
      doesWriteExpireRead(readEssay, async () => {
        await expect(sync(grimoire, () => syncedAt)).resolves.toBe("synced");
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

    const after = await zoteroPassageOf(owner, grimoire);

    expect(entriesOf(after)).toStrictEqual([
      "Austen, Jane. Emma: A Novel. Example Press, 2020.",
      "Baldwin, James. Giovanni's Room. Example Press, 2020.",
      "Baldwin, James. Giovanni's Room. Example Press, 2020.",
      "Zola, Émile. Germinal. Example Press, 2020.",
    ]);
    // The retitled work keeps its identity.
    expect(after.references[0]?.id).toBe(emma.id);
    expect(new Set(after.references.map(({ id }) => id)).size).toBe(
      after.references.length,
    );
    expect(after.passage.name).toBe("Reading list");
    expect(after.collectionName).toBe("Reading list");
    expect(after.lastSyncProblem).toBeNull();
    expect(after.syncedAt).toStrictEqual(syncedAt);

    // A custom name stays through later renames.
    await expect(
      saveZoteroPassageSettings(
        owner.id,
        { grimoireId: grimoire.grimoireId, passageId: grimoire.passageId },
        { name: "Thesis sources", checkable: false },
      ),
    ).resolves.toBe("saved");

    await rename("Old reading");

    await expect(sync(grimoire)).resolves.toBe("synced");

    const renamed = await zoteroPassageOf(owner, grimoire);

    expect(renamed.passage.name).toBe("Thesis sources");
    expect(renamed.collectionName).toBe("Old reading");
  });

  test("a work that Zotero gives no entry for keeps the entry it had", async () => {
    const owner = await testUser();
    const grimoire = await zoteroGrimoire(owner, { items: TWO_BOOKS });
    const [austen = ""] = grimoire.itemKeys;
    const emma = await referenceBy(grimoire, "Austen");
    const readEssay = await citedParagraph(grimoire, [
      { id: emma.id, ownText: null },
    ]);
    await steerZotero(grimoire.username, {
      kind: "edit-item",
      itemKey: austen,
      edit: { bib: "" },
    });

    await expect(sync(grimoire)).resolves.toBe("synced");
    await expect(referenceBy(grimoire, "Austen")).resolves.toMatchObject({
      id: emma.id,
      entry: emma.entry,
    });
    expect((await readEssay())?.current?.citations).toMatchObject([
      { referenceId: emma.id, entry: emma.entry },
    ]);
  });

  test("a sync that Zotero limits says so, and keeps the references", async () => {
    const owner = await testUser();
    const grimoire = await zoteroGrimoire(owner, { items: TWO_BOOKS });
    const { references } = await zoteroPassageOf(owner, grimoire);
    spyOnErrorLog();
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response("", { status: HTTP_STATUS.tooManyRequests }),
    );

    await expect(sync(grimoire)).resolves.toBe("zotero-busy");
    await expect(zoteroPassageOf(owner, grimoire)).resolves.toMatchObject({
      lastSyncProblem: "zotero-busy",
      unavailable: null,
      references,
    });
  });

  test("a sync of a collection that is too large says so, and keeps the references", async () => {
    const owner = await testUser();
    const grimoire = await zoteroGrimoire(owner, { items: TWO_BOOKS });
    const { references } = await zoteroPassageOf(owner, grimoire);
    spyOnErrorLog();
    answerWithTooManyItems();

    await expect(sync(grimoire)).resolves.toBe("collection-too-large");
    await expect(zoteroPassageOf(owner, grimoire)).resolves.toMatchObject({
      lastSyncProblem: "collection-too-large",
      unavailable: null,
      references,
    });
  });

  test("a sync that fails in the site itself says so, and lets the passage go", async () => {
    const owner = await testUser();
    const grimoire = await zoteroGrimoire(owner, { items: TWO_BOOKS });
    spyOnErrorLog();
    const { running, release } = await heldSync(grimoire);
    vi.spyOn(getDb(), "transaction").mockRejectedValueOnce(
      Object.assign(new Error("connect ECONNREFUSED"), {
        code: "ECONNREFUSED",
      }),
    );
    await release();

    await expect(running).rejects.toMatchObject({
      errorCase: "database-unreachable",
    });
    await expect(zoteroPassageOf(owner, grimoire)).resolves.toMatchObject({
      lastSyncProblem: "site-fault",
      unavailable: null,
    });
    await expect(sync(grimoire)).resolves.toBe("synced");
  });

  test("a failed sync keeps the references, and the next one brings what is new", async () => {
    const owner = await testUser();
    const grimoire = await zoteroGrimoire(owner, { items: TWO_BOOKS });
    const { username, collectionKey } = grimoire;
    const before = await zoteroPassageOf(owner, grimoire);
    await steerZotero(username, {
      kind: "add-item",
      item: {
        bib: bookBib("Baldwin, James", "Giovanni's Room"),
        collections: [collectionKey],
      },
    });
    await steerZotero(username, { kind: "fail", isFailing: true });

    await expect(sync(grimoire)).resolves.toBe("zotero-unavailable");
    await expect(zoteroPassageOf(owner, grimoire)).resolves.toStrictEqual({
      ...before,
      lastSyncProblem: "zotero-unavailable",
    });

    await steerZotero(username, { kind: "fail", isFailing: false });

    await expect(sync(grimoire)).resolves.toBe("synced");

    const after = await zoteroPassageOf(owner, grimoire);

    expect(authorsOf(after.references)).toStrictEqual([
      "Austen",
      "Baldwin",
      "Zola",
    ]);
    expect(after.lastSyncProblem).toBeNull();
  });
});
