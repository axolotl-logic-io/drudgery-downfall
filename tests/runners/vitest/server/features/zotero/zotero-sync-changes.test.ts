// A sync reads the items only when the library or the style has changed since,
// and writes only what differs.
import { eq, sql } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { steerZotero } from "#tests/shared/zotero/fake-zotero-test-kit.ts";
import {
  bookBib,
  type ZoteroGrimoire,
  zoteroGrimoire,
  zoteroPassageOf,
} from "#tests/shared/zotero/zotero-test-kit.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { essayCitations } from "@/server/shared/db/tables/essays.ts";
import {
  zoteroPassages,
  zoteroReferences,
} from "@/server/shared/db/tables/zotero.ts";
import {
  citedParagraph,
  entriesOf,
  referenceBy,
  sync,
  TWO_BOOKS,
} from "./zotero-sync-test-kit.ts";

// Changes the stored entry of every reference in the passage, which only a sync
// that reads the items again puts right.
async function spoilEntries({ passageId }: ZoteroGrimoire): Promise<void> {
  await getDb()
    .update(zoteroReferences)
    .set({ entry: [{ text: "Spoiled, Entry.", italic: false }] })
    .where(eq(zoteroReferences.passageId, passageId));
}

// The transaction that last wrote each of the passage's references and their
// citations, by the reference's item.
async function lastWrites({
  passageId,
}: ZoteroGrimoire): Promise<
  Map<string, { readonly reference: string; readonly citation: string | null }>
> {
  const rows = await getDb()
    .select({
      itemKey: zoteroReferences.itemKey,
      reference: sql<string>`${zoteroReferences}.xmin::text`,
      citation: sql<string | null>`${essayCitations}.xmin::text`,
    })
    .from(zoteroReferences)
    .leftJoin(
      essayCitations,
      eq(essayCitations.referenceId, zoteroReferences.id),
    )
    .where(eq(zoteroReferences.passageId, passageId));
  return new Map(rows.map(({ itemKey, ...writes }) => [itemKey, writes]));
}

describe("a sync of a library that may not have changed", () => {
  test("a sync of an unchanged library leaves the references, and says that it synced", async () => {
    const owner = await testUser();
    const syncedAt = new Date("2026-11-20T10:00:00Z");
    const grimoire = await zoteroGrimoire(owner, { items: TWO_BOOKS });
    await steerZotero(grimoire.username, { kind: "fail", isFailing: true });

    await expect(sync(grimoire)).resolves.toBe("zotero-unavailable");

    await steerZotero(grimoire.username, { kind: "fail", isFailing: false });
    await spoilEntries(grimoire);
    const { references } = await zoteroPassageOf(owner, grimoire);

    await expect(sync(grimoire, () => syncedAt)).resolves.toBe("synced");
    await expect(zoteroPassageOf(owner, grimoire)).resolves.toMatchObject({
      syncedAt,
      lastSyncProblem: null,
      references,
    });
  });

  test("a sync writes only the references and citations that changed", async () => {
    const owner = await testUser();
    const grimoire = await zoteroGrimoire(owner, { items: TWO_BOOKS });
    const [austen = "", zola = ""] = grimoire.itemKeys;
    await citedParagraph(grimoire, [
      { id: (await referenceBy(grimoire, "Austen")).id, ownText: null },
      { id: (await referenceBy(grimoire, "Zola")).id, ownText: null },
    ]);
    const before = await lastWrites(grimoire);
    await steerZotero(grimoire.username, {
      kind: "edit-item",
      itemKey: zola,
      edit: { bib: bookBib("Zola, Émile", "Nana") },
    });

    await expect(sync(grimoire)).resolves.toBe("synced");

    const after = await lastWrites(grimoire);

    expect(after.get(austen)).toStrictEqual(before.get(austen));
    expect(after.get(zola)?.reference).not.toBe(before.get(zola)?.reference);
    expect(after.get(zola)?.citation).not.toBe(before.get(zola)?.citation);
  });

  test("a sync reads an unchanged library again when its entries have another style", async () => {
    const owner = await testUser();
    const grimoire = await zoteroGrimoire(owner, { items: TWO_BOOKS });
    const { references } = await zoteroPassageOf(owner, grimoire);
    await spoilEntries(grimoire);
    await getDb()
      .update(zoteroPassages)
      .set({
        itemsVersion: sql`regexp_replace(${zoteroPassages.itemsVersion}, '^\\S+', 'another-style')`,
      })
      .where(eq(zoteroPassages.passageId, grimoire.passageId));

    await expect(sync(grimoire)).resolves.toBe("synced");
    await expect(zoteroPassageOf(owner, grimoire)).resolves.toMatchObject({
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
      const grimoire = await zoteroGrimoire(owner, {
        items: [...TWO_BOOKS, item],
      });
      await spoilEntries(grimoire);

      await expect(sync(grimoire)).resolves.toBe("synced");
      expect(entriesOf(await zoteroPassageOf(owner, grimoire))).toStrictEqual(
        expect.arrayContaining([
          "Austen, Jane. Emma. Example Press, 2020.",
          "Zola, Émile. Germinal. Example Press, 2020.",
        ]),
      );
    },
  );
});
