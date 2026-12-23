// Burying a Zotero List passage's references against the test database
// and the run's fake Zotero (test/support/zotero/fake-zotero.ts): who in a
// quest may bury and unbury a reference, the place it comes back to, and
// what a sync leaves.
import { describe, expect, test } from "vitest";
import type { User } from "@/domain/features/accounts/user.ts";
import type { ZoteroReferenceId } from "@/domain/features/zotero/zotero.ts";
import type { ZoteroReferenceSummary } from "@/domain/features/zotero/zotero-passage.ts";
import { buryZoteroReference } from "@/server/db/features/zotero/zotero-reference-writes.ts";
import {
  readGrimoireZoteroReferences,
  readZoteroPassage,
} from "../../support/test-database/page-reads-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import {
  zoteroNoteWrites,
  zoteroTagWrites,
} from "../../support/zotero/fake-zotero-kit.ts";
import {
  bookBib,
  fakeZoteroOrigin,
  type ZoteroGrimoire,
  zoteroGrimoire,
  zoteroPassageOf,
} from "../../support/zotero/zotero-test-kit.ts";
import { doesWriteExpireRead } from "../test-database/read-cache-test-kit.ts";
import { sharedZoteroGrimoire } from "./zotero-access-test-kit.ts";
import { authorsOf, move, referenceBy, sync } from "./zotero-sync-test-kit.ts";

// Austen, Brontë, Carroll and Dickens, in that Works Cited order.
const FOUR_BOOKS = [
  { bib: bookBib("Dickens, Charles", "Great Expectations") },
  { bib: bookBib("Carroll, Lewis", "Alice's Adventures in Wonderland") },
  { bib: bookBib("Austen, Jane", "Emma") },
  { bib: bookBib("Brontë, Charlotte", "Jane Eyre") },
];

// Each reference's author, in the list's order, the open ones and the
// buried ones apart.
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

function bury(
  user: User,
  quest: ZoteroGrimoire,
  referenceId: ZoteroReferenceId,
  isBuried: boolean,
): ReturnType<typeof buryZoteroReference> {
  return buryZoteroReference(
    user.id,
    { questId: quest.questId, listId: quest.listId, referenceId },
    isBuried,
  );
}

describe("use_case_bury_zotero_reference", () => {
  test("the owner and members share what is buried; no one else can bury", async () => {
    expect.hasAssertions();

    const { quest, member, outsiders } = await sharedZoteroGrimoire({
      items: FOUR_BOOKS,
    });
    const { owner } = quest;
    const imported = await zoteroPassageOf(owner, quest);
    const bronte = referenceBy(imported, "Brontë").id;
    const carroll = referenceBy(imported, "Carroll").id;
    function overview(): ReturnType<typeof readGrimoireZoteroReferences> {
      return readGrimoireZoteroReferences(member.id, quest.questId);
    }

    // The owner's burial, which the member sees.
    await expect(
      doesWriteExpireRead(overview, async () => {
        await expect(bury(owner, quest, bronte, true)).resolves.toBe("saved");
      }),
    ).resolves.toBe(true);
    expect(sections(await zoteroPassageOf(member, quest))).toStrictEqual({
      open: ["Austen", "Carroll", "Dickens"],
      buried: ["Brontë"],
    });
    const references = (await overview()).get(quest.listId) ?? [];
    expect(sections({ references })).toStrictEqual(
      sections(await zoteroPassageOf(member, quest)),
    );
    await expect(bury(member, quest, bronte, true)).resolves.toBe("unchanged");

    // A member's unburial, which the owner sees.
    await expect(
      doesWriteExpireRead(
        () => zoteroPassageOf(owner, quest),
        async () => {
          await expect(bury(member, quest, bronte, false)).resolves.toBe(
            "saved",
          );
        },
      ),
    ).resolves.toBe(true);
    expect(sections(await zoteroPassageOf(owner, quest))).toStrictEqual({
      open: ["Austen", "Brontë", "Carroll", "Dickens"],
      buried: [],
    });

    await expect(
      Promise.all(
        outsiders.map(async (outsider) => ({
          list: await readZoteroPassage(
            outsider.id,
            quest.questId,
            quest.listId,
          ),
          references: await readGrimoireZoteroReferences(
            outsider.id,
            quest.questId,
          ),
          bury: await bury(outsider, quest, carroll, true),
        })),
      ),
    ).resolves.toStrictEqual(
      outsiders.map(() => ({
        list: undefined,
        references: new Map(),
        bury: "missing",
      })),
    );
    expect(sections(await zoteroPassageOf(owner, quest)).buried).toStrictEqual(
      [],
    );
  });

  test("a reference of another list is not found", async () => {
    const owner = await testUser();
    const quest = await zoteroGrimoire(owner, { items: FOUR_BOOKS });
    const other = await zoteroGrimoire(owner, { items: FOUR_BOOKS });
    const theirs = await zoteroPassageOf(owner, other);

    await expect(
      bury(owner, quest, referenceBy(theirs, "Austen").id, true),
    ).resolves.toBe("missing");
    expect(sections(await zoteroPassageOf(owner, other)).buried).toStrictEqual(
      [],
    );
  });

  test("an unburied reference comes back to its place among the others, as they were reordered", async () => {
    const owner = await testUser();
    const quest = await zoteroGrimoire(owner, { items: FOUR_BOOKS });
    const imported = await zoteroPassageOf(owner, quest);
    const austen = referenceBy(imported, "Austen").id;
    const bronte = referenceBy(imported, "Brontë").id;
    await bury(owner, quest, bronte, true);

    await expect(move(owner, quest, austen, undefined)).resolves.toBe("saved");

    await expect(bury(owner, quest, bronte, false)).resolves.toBe("saved");

    expect(sections(await zoteroPassageOf(owner, quest)).open).toStrictEqual([
      "Brontë",
      "Carroll",
      "Dickens",
      "Austen",
    ]);
  });
});

describe("use_case_sync_zotero_list_passage: burials", () => {
  test("a sync keeps a reference buried and sends nothing for it", async () => {
    const owner = await testUser();
    const quest = await zoteroGrimoire(owner, { items: FOUR_BOOKS });
    const imported = await zoteroPassageOf(owner, quest);
    await bury(owner, quest, referenceBy(imported, "Dickens").id, true);

    await expect(sync(quest)).resolves.toBe("synced");

    expect(sections(await zoteroPassageOf(owner, quest))).toStrictEqual({
      open: ["Austen", "Brontë", "Carroll"],
      buried: ["Dickens"],
    });

    const { zoteroUserId } = quest.account;

    await expect(
      zoteroTagWrites(fakeZoteroOrigin(), zoteroUserId),
    ).resolves.toStrictEqual([]);
    await expect(
      zoteroNoteWrites(fakeZoteroOrigin(), zoteroUserId),
    ).resolves.toStrictEqual([]);
  });
});
