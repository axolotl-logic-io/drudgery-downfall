import { describe, expect, test } from "vitest";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import {
  readGoalZoteroReferences,
  readZoteroPassage,
} from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { steerZotero } from "#tests/shared/zotero/fake-zotero-test-kit.ts";
import { bookBib, zoteroGoal, zoteroPassageOf } from "#tests/shared/zotero/zotero-test-kit.ts";
import type { ZoteroReferenceSummary } from "@/domain/features/zotero/zotero-passage.ts";
import {
  authorsOf,
  editReference,
  move,
  referenceBy,
  sharedZoteroGoal,
  sync,
} from "./zotero-sync-test-kit.ts";

const FOUR_BOOKS = [
  { bib: bookBib("Dickens, Charles", "Great Expectations") },
  { bib: bookBib("Carroll, Lewis", "Alice's Adventures in Wonderland") },
  { bib: bookBib("Austen, Jane", "Emma") },
  { bib: bookBib("Brontë, Charlotte", "Jane Eyre") },
];

function sections(zotero: { readonly references: readonly ZoteroReferenceSummary[] }): {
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
    const { goal, member, outsiders } = await sharedZoteroGoal({
      items: FOUR_BOOKS,
    });
    const { owner } = goal;
    const bronte = await referenceBy(goal, "Brontë");
    const carroll = await referenceBy(goal, "Carroll");
    function overview(): ReturnType<typeof readGoalZoteroReferences> {
      return readGoalZoteroReferences(member.id, goal.goalId);
    }

    await expect(
      doesWriteExpireRead(overview, async () => {
        await expect(editReference(owner, goal, bronte, { buried: true })).resolves.toStrictEqual({
          kind: "saved",
        });
      }),
    ).resolves.toBe(true);
    expect(sections(await zoteroPassageOf(member, goal))).toStrictEqual({
      open: ["Austen", "Carroll", "Dickens"],
      buried: ["Brontë"],
    });
    const references = (await overview()).get(goal.passageId) ?? [];
    expect(sections({ references })).toStrictEqual(sections(await zoteroPassageOf(member, goal)));
    await expect(editReference(member, goal, bronte, { buried: true })).resolves.toStrictEqual({
      kind: "unchanged",
    });

    await expect(
      doesWriteExpireRead(
        () => zoteroPassageOf(owner, goal),
        async () => {
          await expect(
            editReference(member, goal, bronte, { buried: false }),
          ).resolves.toStrictEqual({ kind: "saved" });
        },
      ),
    ).resolves.toBe(true);
    expect(sections(await zoteroPassageOf(owner, goal))).toStrictEqual({
      open: ["Austen", "Brontë", "Carroll", "Dickens"],
      buried: [],
    });

    await expect(
      Promise.all(
        outsiders.map(async (outsider) => ({
          passage: await readZoteroPassage(outsider.id, goal.goalId, goal.passageId),
          references: await readGoalZoteroReferences(outsider.id, goal.goalId),
          bury: await editReference(outsider, goal, carroll, {
            buried: true,
          }),
        })),
      ),
    ).resolves.toStrictEqual(
      outsiders.map(() => ({
        passage: undefined,
        references: new Map(),
        bury: { kind: "missing" },
      })),
    );
    expect(sections(await zoteroPassageOf(owner, goal)).buried).toStrictEqual([]);
  });

  test("a reference of another passage is not found", async () => {
    const owner = await testUser();
    const goal = await zoteroGoal(owner, { items: FOUR_BOOKS });
    const other = await zoteroGoal(owner, { items: FOUR_BOOKS });

    await expect(
      editReference(owner, goal, await referenceBy(other, "Austen"), {
        buried: true,
      }),
    ).resolves.toStrictEqual({ kind: "missing" });
    expect(sections(await zoteroPassageOf(owner, other)).buried).toStrictEqual([]);
  });

  test("an unburied reference comes back to its place among the others, as they were reordered", async () => {
    const owner = await testUser();
    const goal = await zoteroGoal(owner, { items: FOUR_BOOKS });
    const austen = await referenceBy(goal, "Austen");
    const bronte = await referenceBy(goal, "Brontë");
    await editReference(owner, goal, bronte, { buried: true });

    await expect(move(owner, goal, austen)).resolves.toStrictEqual({ kind: "saved" });

    await expect(editReference(owner, goal, bronte, { buried: false })).resolves.toStrictEqual({
      kind: "saved",
    });

    expect(sections(await zoteroPassageOf(owner, goal)).open).toStrictEqual([
      "Brontë",
      "Carroll",
      "Dickens",
      "Austen",
    ]);
  });
});

describe("buried references when a Zotero List passage syncs", () => {
  test("a sync keeps a reference buried", async () => {
    const owner = await testUser();
    const goal = await zoteroGoal(owner, { items: FOUR_BOOKS });
    await editReference(owner, goal, await referenceBy(goal, "Dickens"), { buried: true });
    await steerZotero(goal.username, {
      kind: "edit-item",
      itemKey: goal.itemKeys[0] ?? "",
      edit: { bib: bookBib("Dickens, Charles", "Bleak House") },
    });

    await expect(sync(goal)).resolves.toStrictEqual({ kind: "saved" });

    expect(sections(await zoteroPassageOf(owner, goal))).toStrictEqual({
      open: ["Austen", "Brontë", "Carroll"],
      buried: ["Dickens"],
    });
  });
});
