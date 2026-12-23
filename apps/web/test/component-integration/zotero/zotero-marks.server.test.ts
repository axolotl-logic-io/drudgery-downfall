// Checkmarks on the references of Zotero List passages, against the test
// database and the run's fake Zotero (test/support/zotero/fake-zotero.ts).
// They belong to Drudgery's Downfall: a sync neither reads nor changes them.
import { describe, expect, test } from "vitest";
import { disconnectZotero } from "@/server/features/zotero/zotero-connection.ts";
import { saveZoteroPassageSettings } from "@/server/features/zotero/zotero-settings-writes.ts";
import { readExperience } from "../../support/test-database/experience-test-kit.ts";
import { readZoteroPassage } from "../../support/test-database/page-reads-test-kit.ts";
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
  heldSync,
  mark,
  referenceBy,
  sharedZoteroGrimoire,
  sync,
  TWO_BOOKS,
} from "./zotero-sync-test-kit.ts";

// The authors of the checked references in the quest's list.
async function checkedIn(quest: ZoteroGrimoire): Promise<string[]> {
  const { references } = await zoteroPassageOf(quest.owner, quest);
  return authorsOf(references.filter(({ checked }) => checked));
}

describe("use_case_check_zotero_reference", () => {
  test("the owner and members share marks, which gain nothing; no one else can mark", async () => {
    expect.hasAssertions();

    const { quest, member, outsiders } = await sharedZoteroGrimoire({
      items: TWO_BOOKS,
      checkable: true,
    });
    const { owner, questId, listId } = quest;
    const { experience } = await readExperience(owner.id);
    const austen = await referenceBy(quest, "Austen");

    expect(austen.checked).toBe(false);

    await expect(
      doesWriteExpireRead(
        () => zoteroPassageOf(owner, quest),
        async () => {
          await expect(mark(member, quest, austen, true)).resolves.toBe(
            "saved",
          );
        },
      ),
    ).resolves.toBe(true);
    await expect(checkedIn(quest)).resolves.toStrictEqual(["Austen"]);

    // The last mark wins.
    await expect(mark(owner, quest, austen, false)).resolves.toBe("saved");
    await expect(mark(member, quest, austen, false)).resolves.toBe("unchanged");
    await expect(mark(member, quest, austen, true)).resolves.toBe("saved");

    await expect(
      Promise.all(
        outsiders.map(async (outsider) => ({
          list: await readZoteroPassage(outsider.id, questId, listId),
          mark: await mark(outsider, quest, austen, false),
        })),
      ),
    ).resolves.toStrictEqual(
      outsiders.map(() => ({ list: undefined, mark: "missing" })),
    );
    await expect(checkedIn(quest)).resolves.toStrictEqual(["Austen"]);
    expect((await readExperience(owner.id)).experience).toBe(experience);
    expect((await readExperience(member.id)).experience).toBe(0);
  });

  test("marks work while the collection is unavailable", async () => {
    const quest = await zoteroGrimoire(await testUser(), {
      items: TWO_BOOKS,
      checkable: true,
    });
    await disconnectZotero(quest.owner.id);

    expect((await zoteroPassageOf(quest.owner, quest)).unavailable).toBe(
      "access-ended",
    );
    await expect(
      mark(quest.owner, quest, await referenceBy(quest, "Zola"), true),
    ).resolves.toBe("saved");
    await expect(checkedIn(quest)).resolves.toStrictEqual(["Zola"]);
  });

  test("turning Checkable off refuses marks and keeps the ones made", async () => {
    const quest = await zoteroGrimoire(await testUser(), {
      items: TWO_BOOKS,
      checkable: true,
    });
    const { owner, questId, listId } = quest;
    const [austen, zola] = await Promise.all([
      referenceBy(quest, "Austen"),
      referenceBy(quest, "Zola"),
    ]);
    function setCheckable(isCheckable: boolean): Promise<unknown> {
      return saveZoteroPassageSettings(
        owner.id,
        { questId, listId },
        { name: "Reading", checkable: isCheckable },
      );
    }
    await mark(owner, quest, austen, true);

    await expect(setCheckable(false)).resolves.toBe("saved");
    expect((await zoteroPassageOf(owner, quest)).checkable).toBe(false);
    await expect(mark(owner, quest, austen, false)).resolves.toBe("closed");
    await expect(mark(owner, quest, zola, true)).resolves.toBe("closed");

    await expect(setCheckable(true)).resolves.toBe("saved");
    expect((await zoteroPassageOf(owner, quest)).checkable).toBe(true);
    await expect(checkedIn(quest)).resolves.toStrictEqual(["Austen"]);
  });
});

describe("use_case_sync_zotero_list_passage: checkmarks", () => {
  test("a sync keeps every mark, whatever tags Zotero has", async () => {
    const quest = await zoteroGrimoire(await testUser(), {
      items: [
        { bib: bookBib("Austen, Jane", "Emma"), tags: ["read"] },
        { bib: bookBib("Zola, Émile", "Germinal") },
      ],
      checkable: true,
    });
    const { owner, username, collectionKey, itemKeys } = quest;

    await expect(checkedIn(quest)).resolves.toStrictEqual([]);

    await mark(owner, quest, await referenceBy(quest, "Zola"), true);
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

    await expect(sync(quest)).resolves.toBe("synced");
    expect(
      authorsOf((await zoteroPassageOf(owner, quest)).references),
    ).toStrictEqual(["Austen", "Morrison", "Zola"]);
    await expect(checkedIn(quest)).resolves.toStrictEqual(["Zola"]);
  });

  test("a mark made during a sync stays", async () => {
    const quest = await zoteroGrimoire(await testUser(), {
      items: TWO_BOOKS,
      checkable: true,
    });
    const austen = await referenceBy(quest, "Austen");
    const { running, release } = await heldSync(quest);

    await expect(mark(quest.owner, quest, austen, true)).resolves.toBe("saved");

    await release();

    await expect(running).resolves.toBe("synced");
    await expect(checkedIn(quest)).resolves.toStrictEqual(["Austen"]);
  });
});
