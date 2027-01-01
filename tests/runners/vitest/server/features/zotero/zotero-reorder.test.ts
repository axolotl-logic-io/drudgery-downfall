import { describe, expect, test } from "vitest";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { steerZotero } from "#tests/shared/zotero/fake-zotero-test-kit.ts";
import { bookBib, zoteroGoal, zoteroPassageOf } from "#tests/shared/zotero/zotero-test-kit.ts";
import {
  authorsIn,
  authorsOf,
  move,
  referenceBy,
  sharedZoteroGoal,
  sync,
} from "./zotero-sync-test-kit.ts";

const BOOKS = [
  { bib: bookBib("Carroll, Lewis", "Alice's Adventures in Wonderland") },
  { bib: bookBib("Austen, Jane", "Emma") },
  { bib: bookBib("Brontë, Charlotte", "Jane Eyre") },
];

describe("reordering Zotero references", () => {
  test("the owner and members share one order; no one else can move", async () => {
    const { goal, member, outsiders } = await sharedZoteroGoal({
      items: BOOKS,
    });
    const { owner } = goal;

    await expect(authorsIn(goal)).resolves.toStrictEqual(["Austen", "Brontë", "Carroll"]);

    const austen = await referenceBy(goal, "Austen");
    const bronte = await referenceBy(goal, "Brontë");
    const carroll = await referenceBy(goal, "Carroll");

    await expect(
      doesWriteExpireRead(
        () => zoteroPassageOf(member, goal),
        async () => {
          await expect(move(owner, goal, carroll, austen)).resolves.toStrictEqual({
            kind: "saved",
          });
        },
      ),
    ).resolves.toBe(true);
    expect(authorsOf((await zoteroPassageOf(member, goal)).references)).toStrictEqual([
      "Carroll",
      "Austen",
      "Brontë",
    ]);

    await expect(
      doesWriteExpireRead(
        () => zoteroPassageOf(owner, goal),
        async () => {
          await expect(move(member, goal, carroll)).resolves.toStrictEqual({ kind: "saved" });
        },
      ),
    ).resolves.toBe(true);
    await expect(authorsIn(goal)).resolves.toStrictEqual(["Austen", "Brontë", "Carroll"]);
    await expect(
      doesWriteExpireRead(
        () => zoteroPassageOf(member, goal),
        async () => {
          await expect(move(member, goal, bronte, carroll)).resolves.toStrictEqual({
            kind: "unchanged",
          });
        },
      ),
    ).resolves.toBe(true);

    await expect(
      Promise.all(outsiders.map((outsider) => move(outsider, goal, carroll, austen))),
    ).resolves.toStrictEqual(outsiders.map(() => ({ kind: "missing" })));
    await expect(authorsIn(goal)).resolves.toStrictEqual(["Austen", "Brontë", "Carroll"]);
  });

  test("a reference of another passage, or a move before one, is not found", async () => {
    const owner = await testUser();
    const goal = await zoteroGoal(owner, { items: BOOKS });
    const other = await zoteroGoal(owner, { items: BOOKS });
    const [austen, carroll, theirAusten, theirCarroll] = await Promise.all([
      referenceBy(goal, "Austen"),
      referenceBy(goal, "Carroll"),
      referenceBy(other, "Austen"),
      referenceBy(other, "Carroll"),
    ]);

    await expect(move(owner, goal, theirCarroll, austen)).resolves.toStrictEqual({
      kind: "missing",
    });
    await expect(move(owner, goal, carroll, theirAusten)).resolves.toStrictEqual({
      kind: "missing",
    });
    await expect(authorsIn(goal)).resolves.toStrictEqual(["Austen", "Brontë", "Carroll"]);
  });
});

describe("the order of a Zotero List passage after a sync", () => {
  test("a reordered passage keeps its order, adding new works at the end in Works Cited order", async () => {
    const owner = await testUser();
    const goal = await zoteroGoal(owner, { items: BOOKS });
    const { username, collectionKey, itemKeys } = goal;

    await expect(
      move(owner, goal, await referenceBy(goal, "Carroll"), await referenceBy(goal, "Austen")),
    ).resolves.toStrictEqual({ kind: "saved" });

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

    await expect(sync(goal)).resolves.toStrictEqual({ kind: "saved" });

    await expect(authorsIn(goal)).resolves.toStrictEqual(["Carroll", "Austen", "Defoe", "Dickens"]);
  });
});
