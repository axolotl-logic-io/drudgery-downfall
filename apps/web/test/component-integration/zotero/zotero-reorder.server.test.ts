// Reordering a Zotero List passage's references against the test
// database and the run's fake Zotero (test/support/zotero/fake-zotero.ts):
// who in a quest may move a reference, and the order a sync leaves.
import { describe, expect, test } from "vitest";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import { steerZotero } from "../../support/zotero/fake-zotero-kit.ts";
import {
  bookBib,
  type ZoteroGrimoire,
  zoteroGrimoire,
  zoteroPassageOf,
} from "../../support/zotero/zotero-test-kit.ts";
import { doesWriteExpireRead } from "../test-database/read-cache-test-kit.ts";
import {
  authorsOf,
  move,
  referenceBy,
  sharedZoteroGrimoire,
  sync,
} from "./zotero-sync-test-kit.ts";

// Austen, Brontë and Carroll, in that Works Cited order.
const BOOKS = [
  { bib: bookBib("Carroll, Lewis", "Alice's Adventures in Wonderland") },
  { bib: bookBib("Austen, Jane", "Emma") },
  { bib: bookBib("Brontë, Charlotte", "Jane Eyre") },
];

// The authors in the quest's list, in its order.
async function orderIn(quest: ZoteroGrimoire): Promise<string[]> {
  return authorsOf((await zoteroPassageOf(quest.owner, quest)).references);
}

describe("use_case_reorder_zotero_references", () => {
  test("the owner and members share one order; no one else can move", async () => {
    expect.hasAssertions();

    const { quest, member, outsiders } = await sharedZoteroGrimoire({
      items: BOOKS,
    });
    const { owner } = quest;

    await expect(orderIn(quest)).resolves.toStrictEqual([
      "Austen",
      "Brontë",
      "Carroll",
    ]);

    const austen = await referenceBy(quest, "Austen");
    const bronte = await referenceBy(quest, "Brontë");
    const carroll = await referenceBy(quest, "Carroll");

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
          await expect(move(member, quest, carroll)).resolves.toBe("saved");
        },
      ),
    ).resolves.toBe(true);
    await expect(orderIn(quest)).resolves.toStrictEqual([
      "Austen",
      "Brontë",
      "Carroll",
    ]);
    await expect(move(member, quest, bronte, carroll)).resolves.toBe(
      "unchanged",
    );

    await expect(
      Promise.all(
        outsiders.map((outsider) => move(outsider, quest, carroll, austen)),
      ),
    ).resolves.toStrictEqual(outsiders.map(() => "missing"));
    await expect(orderIn(quest)).resolves.toStrictEqual([
      "Austen",
      "Brontë",
      "Carroll",
    ]);
  });

  test("a reference of another list, or a move before one, is not found", async () => {
    const owner = await testUser();
    const quest = await zoteroGrimoire(owner, { items: BOOKS });
    const other = await zoteroGrimoire(owner, { items: BOOKS });
    const [austen, carroll, theirAusten, theirCarroll] = await Promise.all([
      referenceBy(quest, "Austen"),
      referenceBy(quest, "Carroll"),
      referenceBy(other, "Austen"),
      referenceBy(other, "Carroll"),
    ]);

    await expect(move(owner, quest, theirCarroll, austen)).resolves.toBe(
      "missing",
    );
    await expect(move(owner, quest, carroll, theirAusten)).resolves.toBe(
      "missing",
    );
    await expect(orderIn(quest)).resolves.toStrictEqual([
      "Austen",
      "Brontë",
      "Carroll",
    ]);
  });
});

describe("use_case_sync_zotero_list_passage: the order a sync leaves", () => {
  test("a reordered list keeps its order, adding new works at the end in Works Cited order", async () => {
    const owner = await testUser();
    const quest = await zoteroGrimoire(owner, { items: BOOKS });
    const { username, collectionKey, itemKeys } = quest;

    await expect(
      move(
        owner,
        quest,
        await referenceBy(quest, "Carroll"),
        await referenceBy(quest, "Austen"),
      ),
    ).resolves.toBe("saved");

    await steerZotero(username, {
      kind: "edit-item",
      itemKey: itemKeys[2] ?? "",
      edit: { collections: [] },
    });
    await Promise.all(
      ["Dickens, Charles", "Defoe, Daniel"].map((author) =>
        steerZotero(username, {
          kind: "add-item",
          item: {
            bib: bookBib(author, "Collected Works"),
            collections: [collectionKey],
          },
        }),
      ),
    );

    await expect(sync(quest)).resolves.toBe("synced");

    await expect(orderIn(quest)).resolves.toStrictEqual([
      "Carroll",
      "Austen",
      "Defoe",
      "Dickens",
    ]);
  });
});
