import { describe, expect, test } from "vitest";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import {
  readGrimoireZoteroReferences,
  readZoteroPassage,
} from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { steerZotero } from "#tests/shared/zotero/fake-zotero-test-kit.ts";
import {
  bookBib,
  zoteroGrimoire,
  zoteroPassageOf,
} from "#tests/shared/zotero/zotero-test-kit.ts";
import type { ZoteroReferenceSummary } from "@/domain/features/zotero/zotero-passage.ts";
import {
  authorsOf,
  editReference,
  move,
  referenceBy,
  sharedZoteroGrimoire,
  sync,
} from "./zotero-sync-test-kit.ts";

// Austen, Brontë, Carroll and Dickens, in that Works Cited order.
const FOUR_BOOKS = [
  { bib: bookBib("Dickens, Charles", "Great Expectations") },
  { bib: bookBib("Carroll, Lewis", "Alice's Adventures in Wonderland") },
  { bib: bookBib("Austen, Jane", "Emma") },
  { bib: bookBib("Brontë, Charlotte", "Jane Eyre") },
];

// Each reference's author, in the passage's order, the open ones and the buried
// ones apart.
function sections(zotero: {
  readonly references: readonly ZoteroReferenceSummary[];
}): {
  readonly open: string[];
  readonly buried: string[];
} {
  return {
    open: authorsOf(zotero.references.filter(({ buried }) => !buried)),
    buried: authorsOf(zotero.references.filter(({ buried }) => buried)),
  };
}

describe("burying Zotero references", () => {
  test("the owner and members share what is buried; no one else can bury", async () => {
    const { grimoire, member, outsiders } = await sharedZoteroGrimoire({
      items: FOUR_BOOKS,
    });
    const { owner } = grimoire;
    const bronte = await referenceBy(grimoire, "Brontë");
    const carroll = await referenceBy(grimoire, "Carroll");
    function overview(): ReturnType<typeof readGrimoireZoteroReferences> {
      return readGrimoireZoteroReferences(member.id, grimoire.grimoireId);
    }

    // The owner's burial, which the member sees.
    await expect(
      doesWriteExpireRead(overview, async () => {
        await expect(
          editReference(owner, grimoire, bronte, { buried: true }),
        ).resolves.toBe("saved");
      }),
    ).resolves.toBe(true);
    expect(sections(await zoteroPassageOf(member, grimoire))).toStrictEqual({
      open: ["Austen", "Carroll", "Dickens"],
      buried: ["Brontë"],
    });
    const references = (await overview()).get(grimoire.passageId) ?? [];
    expect(sections({ references })).toStrictEqual(
      sections(await zoteroPassageOf(member, grimoire)),
    );
    await expect(
      editReference(member, grimoire, bronte, { buried: true }),
    ).resolves.toBe("unchanged");

    // A member's unburial, which the owner sees.
    await expect(
      doesWriteExpireRead(
        () => zoteroPassageOf(owner, grimoire),
        async () => {
          await expect(
            editReference(member, grimoire, bronte, { buried: false }),
          ).resolves.toBe("saved");
        },
      ),
    ).resolves.toBe(true);
    expect(sections(await zoteroPassageOf(owner, grimoire))).toStrictEqual({
      open: ["Austen", "Brontë", "Carroll", "Dickens"],
      buried: [],
    });

    await expect(
      Promise.all(
        outsiders.map(async (outsider) => ({
          passage: await readZoteroPassage(
            outsider.id,
            grimoire.grimoireId,
            grimoire.passageId,
          ),
          references: await readGrimoireZoteroReferences(
            outsider.id,
            grimoire.grimoireId,
          ),
          bury: await editReference(outsider, grimoire, carroll, {
            buried: true,
          }),
        })),
      ),
    ).resolves.toStrictEqual(
      outsiders.map(() => ({
        passage: undefined,
        references: new Map(),
        bury: "missing",
      })),
    );
    expect(
      sections(await zoteroPassageOf(owner, grimoire)).buried,
    ).toStrictEqual([]);
  });

  test("a reference of another passage is not found", async () => {
    const owner = await testUser();
    const grimoire = await zoteroGrimoire(owner, { items: FOUR_BOOKS });
    const other = await zoteroGrimoire(owner, { items: FOUR_BOOKS });

    await expect(
      editReference(owner, grimoire, await referenceBy(other, "Austen"), {
        buried: true,
      }),
    ).resolves.toBe("missing");
    expect(sections(await zoteroPassageOf(owner, other)).buried).toStrictEqual(
      [],
    );
  });

  test("an unburied reference comes back to its place among the others, as they were reordered", async () => {
    const owner = await testUser();
    const grimoire = await zoteroGrimoire(owner, { items: FOUR_BOOKS });
    const austen = await referenceBy(grimoire, "Austen");
    const bronte = await referenceBy(grimoire, "Brontë");
    await editReference(owner, grimoire, bronte, { buried: true });

    await expect(move(owner, grimoire, austen)).resolves.toBe("saved");

    await expect(
      editReference(owner, grimoire, bronte, { buried: false }),
    ).resolves.toBe("saved");

    expect(sections(await zoteroPassageOf(owner, grimoire)).open).toStrictEqual(
      ["Brontë", "Carroll", "Dickens", "Austen"],
    );
  });
});

describe("buried references when a Zotero List passage syncs", () => {
  test("a sync keeps a reference buried", async () => {
    const owner = await testUser();
    const grimoire = await zoteroGrimoire(owner, { items: FOUR_BOOKS });
    await editReference(
      owner,
      grimoire,
      await referenceBy(grimoire, "Dickens"),
      { buried: true },
    );
    await steerZotero(grimoire.username, {
      kind: "edit-item",
      itemKey: grimoire.itemKeys[0] ?? "",
      edit: { bib: bookBib("Dickens, Charles", "Bleak House") },
    });

    await expect(sync(grimoire)).resolves.toBe("synced");

    expect(sections(await zoteroPassageOf(owner, grimoire))).toStrictEqual({
      open: ["Austen", "Brontë", "Carroll"],
      buried: ["Dickens"],
    });
  });
});
