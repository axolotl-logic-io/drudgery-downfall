import { eq, sql } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { steerZotero } from "#tests/shared/zotero/fake-zotero-test-kit.ts";
import {
  bookBib,
  type ZoteroGoal,
  zoteroGoal,
  zoteroPassageOf,
} from "#tests/shared/zotero/zotero-test-kit.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { essayCitations } from "@/server/shared/db/tables/essays.ts";
import { zoteroPassages, zoteroReferences } from "@/server/shared/db/tables/zotero.ts";
import { citedParagraph, entriesOf, referenceBy, sync, TWO_BOOKS } from "./zotero-sync-test-kit.ts";

async function spoilEntries({ passageId }: ZoteroGoal): Promise<void> {
  await getDb()
    .update(zoteroReferences)
    .set({ entry: [{ text: "Spoiled, Entry.", italic: false }] })
    .where(eq(zoteroReferences.passageId, passageId));
}

async function lastWrites({
  passageId,
}: ZoteroGoal): Promise<
  Map<string, { readonly reference: string; readonly citation: string | null }>
> {
  const rows = await getDb()
    .select({
      itemKey: zoteroReferences.itemKey,
      reference: sql<string>`${zoteroReferences}.xmin::text`,
      citation: sql<string | null>`${essayCitations}.xmin::text`,
    })
    .from(zoteroReferences)
    .leftJoin(essayCitations, eq(essayCitations.referenceId, zoteroReferences.id))
    .where(eq(zoteroReferences.passageId, passageId));
  return new Map(rows.map(({ itemKey, ...writes }) => [itemKey, writes]));
}

describe("a sync of a library that may not have changed", () => {
  test("a sync of an unchanged library leaves the references, and says that it synced", async () => {
    const owner = await testUser();
    const syncedAt = new Date("2026-11-20T10:00:00Z");
    const goal = await zoteroGoal(owner, { items: TWO_BOOKS });
    await steerZotero(goal.username, { kind: "fail", isFailing: true });

    await expect(sync(goal)).resolves.toStrictEqual({ kind: "zotero-unavailable" });

    await steerZotero(goal.username, { kind: "fail", isFailing: false });
    await spoilEntries(goal);
    const { references } = await zoteroPassageOf(owner, goal);

    await expect(sync(goal, () => syncedAt)).resolves.toStrictEqual({ kind: "saved" });
    await expect(zoteroPassageOf(owner, goal)).resolves.toMatchObject({
      syncedAt,
      lastSyncProblem: null,
      references,
    });
  });

  test("a sync writes only the references and citations that changed", async () => {
    const owner = await testUser();
    const goal = await zoteroGoal(owner, { items: TWO_BOOKS });
    const [austen = "", zola = ""] = goal.itemKeys;
    await citedParagraph(goal, [
      { id: (await referenceBy(goal, "Austen")).id, ownText: null },
      { id: (await referenceBy(goal, "Zola")).id, ownText: null },
    ]);
    const before = await lastWrites(goal);
    await steerZotero(goal.username, {
      kind: "edit-item",
      itemKey: zola,
      edit: { bib: bookBib("Zola, Émile", "Nana") },
    });

    await expect(sync(goal)).resolves.toStrictEqual({ kind: "saved" });

    const after = await lastWrites(goal);

    expect(after.get(austen)).toStrictEqual(before.get(austen));
    expect(after.get(zola)?.reference).not.toBe(before.get(zola)?.reference);
    expect(after.get(zola)?.citation).not.toBe(before.get(zola)?.citation);
  });

  test("a sync reads an unchanged library again when its entries have another style", async () => {
    const owner = await testUser();
    const goal = await zoteroGoal(owner, { items: TWO_BOOKS });
    const { references } = await zoteroPassageOf(owner, goal);
    await spoilEntries(goal);
    await getDb()
      .update(zoteroPassages)
      .set({
        itemsVersion: sql`regexp_replace(${zoteroPassages.itemsVersion}, '^\\S+', 'another-style')`,
      })
      .where(eq(zoteroPassages.passageId, goal.passageId));

    await expect(sync(goal)).resolves.toStrictEqual({ kind: "saved" });
    await expect(zoteroPassageOf(owner, goal)).resolves.toMatchObject({
      references,
    });
  });

  test.for([
    { missing: "an entry", item: { bib: "" } },
    {
      missing: "a citation",
      item: { bib: bookBib("Baldwin, James", "Another Country"), citation: "" },
    },
  ])(
    "a sync reads an unchanged library again after Zotero sent a work without $missing",
    async ({ item }) => {
      const owner = await testUser();
      const goal = await zoteroGoal(owner, {
        items: [...TWO_BOOKS, item],
      });
      await spoilEntries(goal);

      await expect(sync(goal)).resolves.toStrictEqual({ kind: "saved" });
      expect(entriesOf(await zoteroPassageOf(owner, goal))).toStrictEqual(
        expect.arrayContaining([
          "Austen, Jane. Emma. Example Press, 2020.",
          "Zola, Émile. Germinal. Example Press, 2020.",
        ]),
      );
    },
  );
});
