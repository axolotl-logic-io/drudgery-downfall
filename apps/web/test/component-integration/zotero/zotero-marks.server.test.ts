// Checkmarks on the references of Zotero List passages, against the test
// database and the run's fake Zotero (test/support/zotero/fake-zotero.ts):
// marking here, and sending the marks with Sync.
import { describe, expect, test } from "vitest";
import {
  PASSAGE_ID,
  type PassageId,
} from "@/domain/features/passages/passage.ts";
import { importZoteroCollection } from "@/server/features/zotero/zotero-sync.ts";
import { addMember } from "../../support/grimoires/grimoire-members-test-kit.ts";
import { readExperience } from "../../support/test-database/experience-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import {
  addZoteroCollection,
  editZoteroItem,
  holdZoteroItems,
  interfereWithZoteroItem,
  releaseZoteroItems,
  zoteroItemNow,
  zoteroItemsHeld,
  zoteroTagWrites,
} from "../../support/zotero/fake-zotero-kit.ts";
import {
  bookBib,
  connectZotero,
  fakeZoteroOrigin,
  type ZoteroGrimoire,
  zoteroGrimoire,
  zoteroPassageOf,
} from "../../support/zotero/zotero-test-kit.ts";
import {
  mark,
  READ,
  referenceBy,
  sync,
  tagsOf,
} from "./zotero-sync-test-kit.ts";

describe("use_case_check_zotero_reference", () => {
  test("the last mark wins, and marking back clears the change", async () => {
    const [owner, member] = await Promise.all([testUser(), testUser()]);
    const quest = await zoteroGrimoire(owner, {
      items: [{ bib: bookBib("Austen, Jane", "Emma") }],
      tag: READ,
    });
    await addMember(owner, quest.questId, member);
    const { id } = referenceBy(await zoteroPassageOf(owner, quest), "Austen");
    const { experience } = await readExperience(owner.id);

    await mark(owner, quest, id, true);
    await mark(member, quest, id, false);

    expect(
      referenceBy(await zoteroPassageOf(owner, quest), "Austen"),
    ).toMatchObject({ checked: false, pending: undefined });

    await mark(member, quest, id, true);

    expect(
      referenceBy(await zoteroPassageOf(member, quest), "Austen").pending,
    ).toBe(true);
    expect((await readExperience(owner.id)).experience).toBe(experience);
    expect((await readExperience(member.id)).experience).toBe(0);
    await expect(
      zoteroTagWrites(fakeZoteroOrigin(), quest.account.zoteroUserId),
    ).resolves.toStrictEqual([]);
  });

  test("lists that share a tag each apply their own changes", async () => {
    const owner = await testUser();
    const quest = await zoteroGrimoire(owner, {
      items: [{ bib: bookBib("Austen, Jane", "Emma"), tags: [{ tag: READ }] }],
      tag: READ,
    });
    const origin = fakeZoteroOrigin();
    const { zoteroUserId } = quest.account;
    const [austen = ""] = quest.itemKeys;
    // The same item, untagged by now, in a second list with the same tag.
    const other = await addZoteroCollection(origin, zoteroUserId, "Novels");
    await editZoteroItem(origin, zoteroUserId, austen, {
      collections: [quest.collectionKey, other],
      tags: [],
    });
    const second: ZoteroGrimoire = {
      ...quest,
      listId: passageIdOf(
        await importZoteroCollection(owner.id, quest.questId, {
          collectionKey: other,
          checkmarkTag: READ,
        }),
      ),
    };
    const first = referenceBy(await zoteroPassageOf(owner, quest), "Austen");
    const twin = referenceBy(await zoteroPassageOf(owner, second), "Austen");

    expect([first.checked, twin.checked]).toStrictEqual([true, false]);

    // Opposing changes: each sync applies its own list's, and the latest
    // one sets the tag.
    await mark(owner, quest, first.id, false);
    await mark(owner, second, twin.id, true);

    await expect(sync(second)).resolves.toBe("synced");
    await expect(tagsOf(quest, austen)).resolves.toStrictEqual([READ]);
    await expect(sync(quest)).resolves.toBe("synced");
    await expect(tagsOf(quest, austen)).resolves.toStrictEqual([]);

    // The list with no change waiting picks up the tag on its next sync.
    expect(
      referenceBy(await zoteroPassageOf(owner, second), "Austen").checked,
    ).toBe(true);
    await expect(sync(second)).resolves.toBe("synced");
    expect(
      referenceBy(await zoteroPassageOf(owner, second), "Austen"),
    ).toMatchObject({ checked: false, pending: undefined });
  });
});

function passageIdOf(imported: unknown): PassageId {
  const { data } = PASSAGE_ID.safeParse(imported);
  if (data === undefined) {
    throw new Error(`Importing answered ${JSON.stringify(imported)}`);
  }
  return data;
}

describe("use_case_sync_zotero_list_passage: checkmarks", () => {
  test("sends pending checkmarks on Sync and keeps the reference's other tags", async () => {
    const owner = await testUser();
    const quest = await zoteroGrimoire(owner, {
      items: [
        {
          bib: bookBib("Austen, Jane", "Emma"),
          tags: [{ tag: "novel" }, { tag: "auto", type: 1 }],
        },
        { bib: bookBib("Zola, Émile", "Germinal"), tags: [{ tag: READ }] },
      ],
      tag: READ,
    });
    const [austen, zola] = quest.itemKeys;
    const zotero = await zoteroPassageOf(owner, quest);

    expect(zotero).toMatchObject({
      checkmarkTag: READ,
      checkmarksShown: true,
      markable: true,
    });
    expect(zotero.references.map(({ checked }) => checked)).toStrictEqual([
      false,
      true,
    ]);

    await expect(
      mark(owner, quest, referenceBy(zotero, "Austen").id, true),
    ).resolves.toBe("saved");
    await expect(
      mark(owner, quest, referenceBy(zotero, "Zola").id, false),
    ).resolves.toBe("saved");
    expect((await zoteroPassageOf(owner, quest)).pending).toBe(2);

    await expect(sync(quest)).resolves.toBe("synced");
    await expect(tagsOf(quest, austen ?? "")).resolves.toStrictEqual([
      "novel",
      "auto",
      READ,
    ]);
    await expect(tagsOf(quest, zola ?? "")).resolves.toStrictEqual([]);

    const item = await zoteroItemNow(
      fakeZoteroOrigin(),
      quest.account.zoteroUserId,
      austen ?? "",
    );

    expect(item?.title).toBe("A work");

    const after = await zoteroPassageOf(owner, quest);

    expect(after.pending).toBe(0);
    expect(after.references.map(({ checked }) => checked)).toStrictEqual([
      true,
      false,
    ]);
    expect(after.lastSync).toMatchObject({ kind: "synced", sent: 2 });
  });

  test("a concurrent Zotero edit is read again before the change is retried", async () => {
    const owner = await testUser();
    const quest = await zoteroGrimoire(owner, {
      items: [{ bib: bookBib("Austen, Jane", "Emma") }],
      tag: READ,
    });
    const [austen = ""] = quest.itemKeys;
    const zotero = await zoteroPassageOf(owner, quest);
    await mark(owner, quest, referenceBy(zotero, "Austen").id, true);
    await interfereWithZoteroItem(
      fakeZoteroOrigin(),
      quest.account.zoteroUserId,
      austen,
      { tags: [{ tag: "added in Zotero" }] },
    );

    await expect(sync(quest)).resolves.toBe("synced");
    await expect(tagsOf(quest, austen)).resolves.toStrictEqual([
      "added in Zotero",
      READ,
    ]);
    await expect(
      zoteroTagWrites(fakeZoteroOrigin(), quest.account.zoteroUserId),
    ).resolves.toStrictEqual([
      { itemKey: austen, tags: ["added in Zotero", READ] },
    ]);
  });

  test("marks made during a sync wait for the next sync when they differ", async () => {
    const [owner, member] = await Promise.all([testUser(), testUser()]);
    const quest = await zoteroGrimoire(owner, {
      items: [
        { bib: bookBib("Austen, Jane", "Emma") },
        { bib: bookBib("Morrison, Toni", "Beloved") },
        { bib: bookBib("Zola, Émile", "Germinal") },
      ],
      tag: READ,
    });
    await addMember(owner, quest.questId, member);
    const origin = fakeZoteroOrigin();
    const { zoteroUserId } = quest.account;
    const [, morrison = ""] = quest.itemKeys;
    const zotero = await zoteroPassageOf(owner, quest);
    const austen = referenceBy(zotero, "Austen");
    const beloved = referenceBy(zotero, "Morrison");
    const zola = referenceBy(zotero, "Zola");
    await mark(owner, quest, austen.id, true);
    // Someone tags Beloved in Zotero, which this sync reads.
    await editZoteroItem(origin, zoteroUserId, morrison, {
      tags: [{ tag: READ }],
    });

    await holdZoteroItems(origin, zoteroUserId);
    const running = sync(quest);
    await zoteroItemsHeld(origin, zoteroUserId);

    await expect(sync(quest)).resolves.toBe("already-syncing");
    await expect(mark(member, quest, austen.id, false)).resolves.toBe("saved");
    await expect(mark(member, quest, beloved.id, true)).resolves.toBe("saved");
    await expect(mark(member, quest, zola.id, true)).resolves.toBe("saved");

    await releaseZoteroItems(origin, zoteroUserId);

    await expect(running).resolves.toBe("synced");

    const after = await zoteroPassageOf(owner, quest);

    // The sync sent Emma's checkmark; the member's later uncheck waits.
    expect(referenceBy(after, "Austen")).toMatchObject({
      checked: true,
      pending: false,
    });
    // Beloved is checked in Zotero now, as the member's mark asked.
    expect(referenceBy(after, "Morrison")).toMatchObject({
      checked: true,
      pending: undefined,
    });
    expect(referenceBy(after, "Zola")).toMatchObject({
      checked: false,
      pending: true,
    });
    expect(after.lastSync).toMatchObject({
      kind: "synced",
      sent: 1,
      waiting: 2,
    });
    expect(after.pending).toBe(2);
  });

  test("a sync with waiting changes needs write access", async () => {
    const owner = await testUser();
    const quest = await zoteroGrimoire(owner, {
      items: [{ bib: bookBib("Austen, Jane", "Emma") }],
      tag: READ,
    });
    const zotero = await zoteroPassageOf(owner, quest);
    await mark(owner, quest, referenceBy(zotero, "Austen").id, true);
    await connectZotero(owner, quest.account, false);

    await expect(sync(quest)).resolves.toBe("no-write-access");

    const after = await zoteroPassageOf(owner, quest);

    expect(after.pending).toBe(1);
    expect(after.lastSync).toMatchObject({
      kind: "failed",
      problem: "no-write-access",
    });
  });
});
