// Reordering a Zotero List passage's references against the test
// database and the run's fake Zotero (test/support/zotero/fake-zotero.ts):
// who in a quest may move a reference, and the order a sync leaves.
import { describe, expect, test } from "vitest";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import {
  addZoteroItem,
  editZoteroItem,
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

// Austen, Brontë and Carroll, in that Works Cited order.
const BOOKS = [
  { bib: bookBib("Carroll, Lewis", "Alice's Adventures in Wonderland") },
  { bib: bookBib("Austen, Jane", "Emma") },
  { bib: bookBib("Brontë, Charlotte", "Jane Eyre") },
];

// Adds a book by author to the quest's collection in Zotero.
async function joins(quest: ZoteroGrimoire, author: string): Promise<void> {
  await addZoteroItem(fakeZoteroOrigin(), quest.account.zoteroUserId, {
    collections: [quest.collectionKey],
    bib: bookBib(author, "Collected Works"),
  });
}

describe("use_case_reorder_zotero_references", () => {
  test("the owner and members share one order; no one else can move", async () => {
    expect.hasAssertions();

    const { quest, member, outsiders } = await sharedZoteroGrimoire({
      items: BOOKS,
    });
    const { owner } = quest;
    const imported = await zoteroPassageOf(owner, quest);

    expect(authorsOf(imported.references)).toStrictEqual([
      "Austen",
      "Brontë",
      "Carroll",
    ]);

    const austen = referenceBy(imported, "Austen").id;
    const bronte = referenceBy(imported, "Brontë").id;
    const carroll = referenceBy(imported, "Carroll").id;

    // The owner's move, which the member sees.
    await expect(
      doesWriteExpireRead(
        () => zoteroPassageOf(member, quest),
        async () => {
          await expect(move(owner, quest, carroll, austen)).resolves.toBe(
            "saved",
          );
        },
      ),
    ).resolves.toBe(true);
    expect(
      authorsOf((await zoteroPassageOf(member, quest)).references),
    ).toStrictEqual(["Carroll", "Austen", "Brontë"]);

    // A member's move to the end, which the owner sees.
    await expect(
      doesWriteExpireRead(
        () => zoteroPassageOf(owner, quest),
        async () => {
          await expect(move(member, quest, carroll, undefined)).resolves.toBe(
            "saved",
          );
        },
      ),
    ).resolves.toBe(true);
    expect(
      authorsOf((await zoteroPassageOf(owner, quest)).references),
    ).toStrictEqual(["Austen", "Brontë", "Carroll"]);
    await expect(move(member, quest, bronte, carroll)).resolves.toBe(
      "unchanged",
    );

    await expect(
      Promise.all(
        outsiders.map((outsider) => move(outsider, quest, carroll, austen)),
      ),
    ).resolves.toStrictEqual(outsiders.map(() => "missing"));
    expect(
      authorsOf((await zoteroPassageOf(owner, quest)).references),
    ).toStrictEqual(["Austen", "Brontë", "Carroll"]);
  });

  test("a reference of another list, or a move before one, is not found", async () => {
    const owner = await testUser();
    const quest = await zoteroGrimoire(owner, { items: BOOKS });
    const other = await zoteroGrimoire(owner, { items: BOOKS });
    const ours = await zoteroPassageOf(owner, quest);
    const theirs = await zoteroPassageOf(owner, other);

    await expect(
      move(
        owner,
        quest,
        referenceBy(theirs, "Carroll").id,
        referenceBy(ours, "Austen").id,
      ),
    ).resolves.toBe("missing");
    await expect(
      move(
        owner,
        quest,
        referenceBy(ours, "Carroll").id,
        referenceBy(theirs, "Austen").id,
      ),
    ).resolves.toBe("missing");
    expect(
      authorsOf((await zoteroPassageOf(owner, quest)).references),
    ).toStrictEqual(["Austen", "Brontë", "Carroll"]);
  });
});

describe("use_case_sync_zotero_list_passage: the order a sync leaves", () => {
  test("a reordered list keeps its order, adding new works at the end in Works Cited order", async () => {
    const owner = await testUser();
    const quest = await zoteroGrimoire(owner, { items: BOOKS });
    const imported = await zoteroPassageOf(owner, quest);

    await expect(
      move(
        owner,
        quest,
        referenceBy(imported, "Carroll").id,
        referenceBy(imported, "Austen").id,
      ),
    ).resolves.toBe("saved");

    const [, , bronte] = quest.itemKeys;
    await editZoteroItem(
      fakeZoteroOrigin(),
      quest.account.zoteroUserId,
      bronte ?? "",
      { collections: [] },
    );
    await joins(quest, "Dickens, Charles");
    await joins(quest, "Defoe, Daniel");

    await expect(sync(quest)).resolves.toBe("synced");

    expect(
      authorsOf((await zoteroPassageOf(owner, quest)).references),
    ).toStrictEqual(["Carroll", "Austen", "Defoe", "Dickens"]);

    // The order stays in Drudgery's Downfall.
    const { zoteroUserId } = quest.account;

    await expect(
      zoteroTagWrites(fakeZoteroOrigin(), zoteroUserId),
    ).resolves.toStrictEqual([]);
    await expect(
      zoteroNoteWrites(fakeZoteroOrigin(), zoteroUserId),
    ).resolves.toStrictEqual([]);
  });
});
