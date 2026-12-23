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

// The authors of the checked references in the grimoire's passage.
async function checkedIn(grimoire: ZoteroGrimoire): Promise<string[]> {
  const { references } = await zoteroPassageOf(grimoire.owner, grimoire);
  return authorsOf(references.filter(({ checked }) => checked));
}

describe("checkmarks on Zotero references", () => {
  test("the owner and members share marks, which gain nothing; no one else can mark", async () => {
    expect.hasAssertions();

    const { grimoire, member, outsiders } = await sharedZoteroGrimoire({
      items: TWO_BOOKS,
      checkable: true,
    });
    const { owner, grimoireId, passageId } = grimoire;
    const { experience } = await readExperience(owner.id);
    const austen = await referenceBy(grimoire, "Austen");

    expect(austen.checked).toBe(false);

    await expect(
      doesWriteExpireRead(
        () => zoteroPassageOf(owner, grimoire),
        async () => {
          await expect(mark(member, grimoire, austen, true)).resolves.toBe(
            "saved",
          );
        },
      ),
    ).resolves.toBe(true);
    await expect(checkedIn(grimoire)).resolves.toStrictEqual(["Austen"]);

    // The last mark wins.
    await expect(mark(owner, grimoire, austen, false)).resolves.toBe("saved");
    await expect(mark(member, grimoire, austen, false)).resolves.toBe(
      "unchanged",
    );
    await expect(mark(member, grimoire, austen, true)).resolves.toBe("saved");

    await expect(
      Promise.all(
        outsiders.map(async (outsider) => ({
          passage: await readZoteroPassage(outsider.id, grimoireId, passageId),
          mark: await mark(outsider, grimoire, austen, false),
        })),
      ),
    ).resolves.toStrictEqual(
      outsiders.map(() => ({ passage: undefined, mark: "missing" })),
    );
    await expect(checkedIn(grimoire)).resolves.toStrictEqual(["Austen"]);
    expect((await readExperience(owner.id)).experience).toBe(experience);
    expect((await readExperience(member.id)).experience).toBe(0);
  });

  test("marks work while the collection is unavailable", async () => {
    const grimoire = await zoteroGrimoire(await testUser(), {
      items: TWO_BOOKS,
      checkable: true,
    });
    await disconnectZotero(grimoire.owner.id);

    expect((await zoteroPassageOf(grimoire.owner, grimoire)).unavailable).toBe(
      "access-ended",
    );
    await expect(
      mark(grimoire.owner, grimoire, await referenceBy(grimoire, "Zola"), true),
    ).resolves.toBe("saved");
    await expect(checkedIn(grimoire)).resolves.toStrictEqual(["Zola"]);
  });

  test("turning Checkable off refuses marks and keeps the ones made", async () => {
    const grimoire = await zoteroGrimoire(await testUser(), {
      items: TWO_BOOKS,
      checkable: true,
    });
    const { owner, grimoireId, passageId } = grimoire;
    const [austen, zola] = await Promise.all([
      referenceBy(grimoire, "Austen"),
      referenceBy(grimoire, "Zola"),
    ]);
    function setCheckable(isCheckable: boolean): Promise<unknown> {
      return saveZoteroPassageSettings(
        owner.id,
        { grimoireId, passageId },
        { name: "Reading", checkable: isCheckable },
      );
    }
    await mark(owner, grimoire, austen, true);

    await expect(setCheckable(false)).resolves.toBe("saved");
    expect((await zoteroPassageOf(owner, grimoire)).checkable).toBe(false);
    // The page that offered the checkmark reads the passage again.
    await expect(
      doesWriteExpireRead(
        () => zoteroPassageOf(owner, grimoire),
        async () => {
          await expect(mark(owner, grimoire, austen, false)).resolves.toBe(
            "closed",
          );
        },
      ),
    ).resolves.toBe(true);
    await expect(mark(owner, grimoire, zola, true)).resolves.toBe("closed");

    await expect(setCheckable(true)).resolves.toBe("saved");
    expect((await zoteroPassageOf(owner, grimoire)).checkable).toBe(true);
    await expect(checkedIn(grimoire)).resolves.toStrictEqual(["Austen"]);
  });
});

describe("checkmarks when a Zotero List passage syncs", () => {
  test("a sync keeps every mark, whatever tags Zotero has", async () => {
    const grimoire = await zoteroGrimoire(await testUser(), {
      items: [
        { bib: bookBib("Austen, Jane", "Emma"), tags: ["read"] },
        { bib: bookBib("Zola, Émile", "Germinal") },
      ],
      checkable: true,
    });
    const { owner, username, collectionKey, itemKeys } = grimoire;

    await expect(checkedIn(grimoire)).resolves.toStrictEqual([]);

    await mark(owner, grimoire, await referenceBy(grimoire, "Zola"), true);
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

    await expect(sync(grimoire)).resolves.toBe("synced");
    expect(
      authorsOf((await zoteroPassageOf(owner, grimoire)).references),
    ).toStrictEqual(["Austen", "Morrison", "Zola"]);
    await expect(checkedIn(grimoire)).resolves.toStrictEqual(["Zola"]);
  });

  test("a mark made during a sync stays", async () => {
    const grimoire = await zoteroGrimoire(await testUser(), {
      items: TWO_BOOKS,
      checkable: true,
    });
    const austen = await referenceBy(grimoire, "Austen");
    const { running, release } = await heldSync(grimoire);

    await expect(mark(grimoire.owner, grimoire, austen, true)).resolves.toBe(
      "saved",
    );

    await release();

    await expect(running).resolves.toBe("synced");
    await expect(checkedIn(grimoire)).resolves.toStrictEqual(["Austen"]);
  });
});
