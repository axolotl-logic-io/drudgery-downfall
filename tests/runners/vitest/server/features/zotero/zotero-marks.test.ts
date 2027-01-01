import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { readExperience } from "#tests/runners/vitest/server/shared/experience-test-kit.ts";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { readZoteroPassage } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { steerZotero } from "#tests/shared/zotero/fake-zotero-test-kit.ts";
import {
  bookBib,
  type ZoteroGoal,
  zoteroGoal,
  zoteroPassageOf,
} from "#tests/shared/zotero/zotero-test-kit.ts";
import { disconnectZotero } from "@/server/features/zotero/zotero-connection.ts";
import { saveZoteroPassageSettings } from "@/server/features/zotero/zotero-settings-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { zoteroReferences } from "@/server/shared/db/tables/zotero.ts";
import {
  authorsOf,
  editReference,
  referenceBy,
  sharedZoteroGoal,
  sync,
  TWO_BOOKS,
} from "./zotero-sync-test-kit.ts";

async function checkedIn(goal: ZoteroGoal): Promise<string[]> {
  const { references } = await zoteroPassageOf(goal.owner, goal);
  return authorsOf(references.filter(({ checked }) => checked));
}

describe("checkmarks on Zotero references", () => {
  test("the owner and members share marks, which gain nothing; no one else can mark", async () => {
    const { goal, member, outsiders } = await sharedZoteroGoal({
      items: TWO_BOOKS,
      checkable: true,
    });
    const { owner, goalId, passageId } = goal;
    const { experience } = await readExperience(owner.id);
    const austen = await referenceBy(goal, "Austen");

    expect(austen.checked).toBe(false);

    await expect(
      doesWriteExpireRead(
        () => zoteroPassageOf(owner, goal),
        async () => {
          await expect(
            editReference(member, goal, austen, { checked: true }),
          ).resolves.toStrictEqual({ kind: "saved" });
        },
      ),
    ).resolves.toBe(true);
    await expect(checkedIn(goal)).resolves.toStrictEqual(["Austen"]);

    await expect(editReference(owner, goal, austen, { checked: false })).resolves.toStrictEqual({
      kind: "saved",
    });
    await expect(editReference(member, goal, austen, { checked: false })).resolves.toStrictEqual({
      kind: "unchanged",
    });
    await expect(editReference(member, goal, austen, { checked: true })).resolves.toStrictEqual({
      kind: "saved",
    });

    await expect(
      Promise.all(
        outsiders.map(async (outsider) => ({
          passage: await readZoteroPassage(outsider.id, goalId, passageId),
          mark: await editReference(outsider, goal, austen, {
            checked: false,
          }),
        })),
      ),
    ).resolves.toStrictEqual(
      outsiders.map(() => ({ passage: undefined, mark: { kind: "missing" } })),
    );
    await expect(checkedIn(goal)).resolves.toStrictEqual(["Austen"]);
    expect((await readExperience(owner.id)).experience).toBe(experience);
    expect((await readExperience(member.id)).experience).toBe(0);
  });

  test("a mark saves its time, which burying keeps and unmarking clears", async () => {
    const goal = await zoteroGoal(await testUser(), {
      items: TWO_BOOKS,
      checkable: true,
    });
    const { owner } = goal;
    const austen = await referenceBy(goal, "Austen");
    async function checkedAt(): Promise<Date | null | undefined> {
      const [row] = await getDb()
        .select({ checkedAt: zoteroReferences.checkedAt })
        .from(zoteroReferences)
        .where(eq(zoteroReferences.id, austen.id));
      return row?.checkedAt;
    }

    await expect(checkedAt()).resolves.toBeNull();

    await editReference(owner, goal, austen, { checked: true });
    const marked = await checkedAt();

    expect(marked).toBeInstanceOf(Date);

    await editReference(owner, goal, austen, { buried: true });

    await expect(checkedAt()).resolves.toStrictEqual(marked);

    await editReference(owner, goal, austen, { checked: false });

    await expect(checkedAt()).resolves.toBeNull();
  });

  test("marks work while the collection is unavailable", async () => {
    const goal = await zoteroGoal(await testUser(), {
      items: TWO_BOOKS,
      checkable: true,
    });
    await disconnectZotero(goal.owner.id);

    expect((await zoteroPassageOf(goal.owner, goal)).unavailable).toBe("access-ended");
    await expect(
      editReference(goal.owner, goal, await referenceBy(goal, "Zola"), {
        checked: true,
      }),
    ).resolves.toStrictEqual({ kind: "saved" });
    await expect(checkedIn(goal)).resolves.toStrictEqual(["Zola"]);
  });

  test("turning Checkable off refuses marks and keeps the ones made", async () => {
    const goal = await zoteroGoal(await testUser(), {
      items: TWO_BOOKS,
      checkable: true,
    });
    const { owner, goalId, passageId } = goal;
    const [austen, zola] = await Promise.all([
      referenceBy(goal, "Austen"),
      referenceBy(goal, "Zola"),
    ]);
    function setCheckable(isCheckable: boolean): Promise<unknown> {
      return saveZoteroPassageSettings(
        owner.id,
        { goalId, passageId },
        { name: "Reading", checkable: isCheckable },
      );
    }
    await editReference(owner, goal, austen, { checked: true });

    await expect(setCheckable(false)).resolves.toStrictEqual({ kind: "saved" });
    expect((await zoteroPassageOf(owner, goal)).checkable).toBe(false);
    await expect(
      doesWriteExpireRead(
        () => zoteroPassageOf(owner, goal),
        async () => {
          await expect(
            editReference(owner, goal, austen, { checked: false }),
          ).resolves.toStrictEqual({ kind: "closed" });
        },
      ),
    ).resolves.toBe(true);
    await expect(editReference(owner, goal, zola, { checked: true })).resolves.toStrictEqual({
      kind: "closed",
    });

    await expect(setCheckable(true)).resolves.toStrictEqual({ kind: "saved" });
    expect((await zoteroPassageOf(owner, goal)).checkable).toBe(true);
    await expect(checkedIn(goal)).resolves.toStrictEqual(["Austen"]);
  });
});

describe("checkmarks when a Zotero List passage syncs", () => {
  test("a sync keeps every mark, whatever tags Zotero has", async () => {
    const goal = await zoteroGoal(await testUser(), {
      items: [
        { bib: bookBib("Austen, Jane", "Emma"), tags: ["read"] },
        { bib: bookBib("Zola, Émile", "Germinal") },
      ],
      checkable: true,
    });
    const { owner, username, collectionKey, itemKeys } = goal;

    await expect(checkedIn(goal)).resolves.toStrictEqual([]);

    await editReference(owner, goal, await referenceBy(goal, "Zola"), {
      checked: true,
    });
    await steerZotero(username, {
      kind: "edit-item",
      itemKey: itemKeys[1] ?? "",
      edit: { bib: bookBib("Zola, Émile", "Nana") },
    });
    await steerZotero(username, {
      kind: "add-item",
      item: {
        bib: bookBib("Morrison, Toni", "Beloved"),
        tags: ["read"],
        collections: [collectionKey],
      },
    });

    await expect(sync(goal)).resolves.toStrictEqual({ kind: "saved" });
    expect(authorsOf((await zoteroPassageOf(owner, goal)).references)).toStrictEqual([
      "Austen",
      "Morrison",
      "Zola",
    ]);
    await expect(checkedIn(goal)).resolves.toStrictEqual(["Zola"]);
  });
});
