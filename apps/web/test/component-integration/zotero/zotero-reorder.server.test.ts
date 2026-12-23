// Reordering a Zotero List passage's references against the test
// database and the run's fake Zotero (test/support/zotero/fake-zotero.ts):
// who in a grimoire may move a reference, and the order a sync leaves.
import { describe, expect, test } from "vitest";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import { steerZotero } from "../../support/zotero/fake-zotero-kit.ts";
import {
  bookBib,
  zoteroGrimoire,
  zoteroPassageOf,
} from "../../support/zotero/zotero-test-kit.ts";
import { doesWriteExpireRead } from "../test-database/read-cache-test-kit.ts";
import {
  authorsIn,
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

describe("reordering Zotero references", () => {
  test("the owner and members share one order; no one else can move", async () => {
    expect.hasAssertions();

    const { grimoire, member, outsiders } = await sharedZoteroGrimoire({
      items: BOOKS,
    });
    const { owner } = grimoire;

    await expect(authorsIn(grimoire)).resolves.toStrictEqual([
      "Austen",
      "Brontë",
      "Carroll",
    ]);

    const austen = await referenceBy(grimoire, "Austen");
    const bronte = await referenceBy(grimoire, "Brontë");
    const carroll = await referenceBy(grimoire, "Carroll");

    // The owner's move, which the member sees.
    await expect(
      doesWriteExpireRead(
        () => zoteroPassageOf(member, grimoire),
        async () => {
          await expect(move(owner, grimoire, carroll, austen)).resolves.toBe(
            "saved",
          );
        },
      ),
    ).resolves.toBe(true);
    expect(
      authorsOf((await zoteroPassageOf(member, grimoire)).references),
    ).toStrictEqual(["Carroll", "Austen", "Brontë"]);

    // A member's move to the end, which the owner sees.
    await expect(
      doesWriteExpireRead(
        () => zoteroPassageOf(owner, grimoire),
        async () => {
          await expect(move(member, grimoire, carroll)).resolves.toBe("saved");
        },
      ),
    ).resolves.toBe(true);
    await expect(authorsIn(grimoire)).resolves.toStrictEqual([
      "Austen",
      "Brontë",
      "Carroll",
    ]);
    // Their page can show an older order, so a move that changes nothing reads
    // the passage again.
    await expect(
      doesWriteExpireRead(
        () => zoteroPassageOf(member, grimoire),
        async () => {
          await expect(move(member, grimoire, bronte, carroll)).resolves.toBe(
            "unchanged",
          );
        },
      ),
    ).resolves.toBe(true);

    await expect(
      Promise.all(
        outsiders.map((outsider) => move(outsider, grimoire, carroll, austen)),
      ),
    ).resolves.toStrictEqual(outsiders.map(() => "missing"));
    await expect(authorsIn(grimoire)).resolves.toStrictEqual([
      "Austen",
      "Brontë",
      "Carroll",
    ]);
  });

  test("a reference of another passage, or a move before one, is not found", async () => {
    const owner = await testUser();
    const grimoire = await zoteroGrimoire(owner, { items: BOOKS });
    const other = await zoteroGrimoire(owner, { items: BOOKS });
    const [austen, carroll, theirAusten, theirCarroll] = await Promise.all([
      referenceBy(grimoire, "Austen"),
      referenceBy(grimoire, "Carroll"),
      referenceBy(other, "Austen"),
      referenceBy(other, "Carroll"),
    ]);

    await expect(move(owner, grimoire, theirCarroll, austen)).resolves.toBe(
      "missing",
    );
    await expect(move(owner, grimoire, carroll, theirAusten)).resolves.toBe(
      "missing",
    );
    await expect(authorsIn(grimoire)).resolves.toStrictEqual([
      "Austen",
      "Brontë",
      "Carroll",
    ]);
  });
});

describe("the order of a Zotero List passage after a sync", () => {
  test("a reordered passage keeps its order, adding new works at the end in Works Cited order", async () => {
    const owner = await testUser();
    const grimoire = await zoteroGrimoire(owner, { items: BOOKS });
    const { username, collectionKey, itemKeys } = grimoire;

    await expect(
      move(
        owner,
        grimoire,
        await referenceBy(grimoire, "Carroll"),
        await referenceBy(grimoire, "Austen"),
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

    await expect(sync(grimoire)).resolves.toBe("synced");

    await expect(authorsIn(grimoire)).resolves.toStrictEqual([
      "Carroll",
      "Austen",
      "Defoe",
      "Dickens",
    ]);
  });
});
