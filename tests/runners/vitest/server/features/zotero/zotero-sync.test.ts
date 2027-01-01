import { describe, expect, test, vi } from "vitest";
import { spyOnErrorLog } from "#tests/runners/vitest/server/shared/error-log-test-kit.ts";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { testEssay } from "#tests/shared/test-database/data-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { steerZotero } from "#tests/shared/zotero/fake-zotero-test-kit.ts";
import { bookBib, zoteroGoal, zoteroPassageOf } from "#tests/shared/zotero/zotero-test-kit.ts";
import { saveZoteroPassageSettings } from "@/server/features/zotero/zotero-settings-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { HTTP_STATUS } from "@/shared/constants/http-status.ts";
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
    const goal = await zoteroGoal(owner, { items: [] });
    await testEssay(owner.id, goal.goalId, "Notes");
    await steerZotero(goal.username, {
      kind: "rename-collection",
      collectionKey: goal.collectionKey,
      name: "Notes",
    });

    await expect(sync(goal)).resolves.toStrictEqual({ kind: "saved" });

    const passage = await zoteroPassageOf(owner, goal);

    expect(passage.collectionName).toBe("Notes");
    expect(passage.passage.name).toBe("Reading");
  });

  test("a sync picks up additions, edits, removals and renames", async () => {
    const owner = await testUser();
    const importedAt = new Date("2026-11-20T09:00:00Z");
    const syncedAt = new Date("2026-11-20T10:00:00Z");
    const goal = await zoteroGoal(owner, {
      items: THREE_BOOKS,
      now: () => importedAt,
    });
    const { username, collectionKey } = goal;
    const [, austen = "", morrison = ""] = goal.itemKeys;
    function rename(name: string): Promise<string> {
      return steerZotero(username, {
        kind: "rename-collection",
        collectionKey,
        name,
      });
    }
    const before = await zoteroPassageOf(owner, goal);

    expect(before.syncedAt).toStrictEqual(importedAt);

    const emma = await referenceBy(goal, "Austen");
    const beloved = await referenceBy(goal, "Morrison");
    const readEssay = await citedParagraph(goal, [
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
        await expect(sync(goal, () => syncedAt)).resolves.toStrictEqual({ kind: "saved" });
      }),
    ).resolves.toBe(true);

    const essay = await readEssay();
    const refreshed = "Emma & Austen (ed.)";

    expect(essay?.collections.flatMap(({ references }) => references)).toContainEqual(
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

    const after = await zoteroPassageOf(owner, goal);

    expect(entriesOf(after)).toStrictEqual([
      "Austen, Jane. Emma: A Novel. Example Press, 2020.",
      "Baldwin, James. Giovanni's Room. Example Press, 2020.",
      "Baldwin, James. Giovanni's Room. Example Press, 2020.",
      "Zola, Émile. Germinal. Example Press, 2020.",
    ]);
    expect(after.references[0]?.id).toBe(emma.id);
    expect(new Set(after.references.map(({ id }) => id)).size).toBe(after.references.length);
    expect(after.passage.name).toBe("Reading list");
    expect(after.collectionName).toBe("Reading list");
    expect(after.lastSyncProblem).toBeNull();
    expect(after.syncedAt).toStrictEqual(syncedAt);

    await expect(
      saveZoteroPassageSettings(
        owner.id,
        { goalId: goal.goalId, passageId: goal.passageId },
        { name: "Thesis sources", checkable: false },
      ),
    ).resolves.toStrictEqual({ kind: "saved" });

    await rename("Old reading");

    await expect(sync(goal)).resolves.toStrictEqual({ kind: "saved" });

    const renamed = await zoteroPassageOf(owner, goal);

    expect(renamed.passage.name).toBe("Thesis sources");
    expect(renamed.collectionName).toBe("Old reading");
  });

  test("a work that Zotero gives no entry for keeps the entry it had", async () => {
    const owner = await testUser();
    const goal = await zoteroGoal(owner, { items: TWO_BOOKS });
    const [austen = ""] = goal.itemKeys;
    const emma = await referenceBy(goal, "Austen");
    const readEssay = await citedParagraph(goal, [{ id: emma.id, ownText: null }]);
    await steerZotero(goal.username, {
      kind: "edit-item",
      itemKey: austen,
      edit: { bib: "" },
    });

    await expect(sync(goal)).resolves.toStrictEqual({ kind: "saved" });
    await expect(referenceBy(goal, "Austen")).resolves.toMatchObject({
      id: emma.id,
      entry: emma.entry,
    });
    expect((await readEssay())?.current?.citations).toMatchObject([
      { referenceId: emma.id, entry: emma.entry },
    ]);
  });

  test("a sync that Zotero limits says so, and keeps the references", async () => {
    const owner = await testUser();
    const goal = await zoteroGoal(owner, { items: TWO_BOOKS });
    const { references } = await zoteroPassageOf(owner, goal);
    spyOnErrorLog();
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response("", { status: HTTP_STATUS.tooManyRequests }),
    );

    await expect(sync(goal)).resolves.toStrictEqual({ kind: "zotero-busy" });
    await expect(zoteroPassageOf(owner, goal)).resolves.toMatchObject({
      lastSyncProblem: "zotero-busy",
      unavailable: null,
      references,
    });
  });

  test("a sync of a collection that is too large says so, and keeps the references", async () => {
    const owner = await testUser();
    const goal = await zoteroGoal(owner, { items: TWO_BOOKS });
    const { references } = await zoteroPassageOf(owner, goal);
    spyOnErrorLog();
    answerWithTooManyItems();

    await expect(sync(goal)).resolves.toStrictEqual({ kind: "collection-too-large" });
    await expect(zoteroPassageOf(owner, goal)).resolves.toMatchObject({
      lastSyncProblem: "collection-too-large",
      unavailable: null,
      references,
    });
  });

  test("a sync that fails in the site itself says so, and lets the passage go", async () => {
    const owner = await testUser();
    const goal = await zoteroGoal(owner, { items: TWO_BOOKS });
    spyOnErrorLog();
    const { running, release } = await heldSync(goal);
    vi.spyOn(getDb(), "transaction").mockRejectedValueOnce(
      Object.assign(new Error("connect ECONNREFUSED"), {
        code: "ECONNREFUSED",
      }),
    );
    await release();

    await expect(running).rejects.toMatchObject({
      errorCase: "database-unreachable",
    });
    await expect(zoteroPassageOf(owner, goal)).resolves.toMatchObject({
      lastSyncProblem: "site-fault",
      unavailable: null,
    });
    await expect(sync(goal)).resolves.toStrictEqual({ kind: "saved" });
  });

  test("a failed sync keeps the references, and the next one brings what is new", async () => {
    const owner = await testUser();
    const goal = await zoteroGoal(owner, { items: TWO_BOOKS });
    const { username, collectionKey } = goal;
    const before = await zoteroPassageOf(owner, goal);
    await steerZotero(username, {
      kind: "add-item",
      item: {
        bib: bookBib("Baldwin, James", "Giovanni's Room"),
        collections: [collectionKey],
      },
    });
    await steerZotero(username, { kind: "fail", isFailing: true });

    await expect(sync(goal)).resolves.toStrictEqual({ kind: "zotero-unavailable" });
    await expect(zoteroPassageOf(owner, goal)).resolves.toStrictEqual({
      ...before,
      lastSyncProblem: "zotero-unavailable",
    });

    await steerZotero(username, { kind: "fail", isFailing: false });

    await expect(sync(goal)).resolves.toStrictEqual({ kind: "saved" });

    const after = await zoteroPassageOf(owner, goal);

    expect(authorsOf(after.references)).toStrictEqual(["Austen", "Baldwin", "Zola"]);
    expect(after.lastSyncProblem).toBeNull();
  });
});
