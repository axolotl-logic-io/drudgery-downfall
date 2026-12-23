// Zotero List passages whose collection Zotero no longer shows, against the test
// database and the run's fake Zotero (test/support/zotero/fake-zotero.ts):
// what closes them and what opens them again.
import { describe, expect, test } from "vitest";
import { disconnectZotero } from "@/server/features/zotero/zotero-connection.ts";
import { readZoteroKey } from "@/server/features/zotero/zotero-key-reads.ts";
import { removeZoteroPassage } from "@/server/features/zotero/zotero-passage-writes.ts";
import { addMember } from "../../support/grimoires/grimoire-members-test-kit.ts";
import { readPassages } from "../../support/test-database/page-reads-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import {
  deleteZoteroCollection,
  failZoteroAfter,
  revokeZoteroKey,
  zoteroTagWrites,
} from "../../support/zotero/fake-zotero-kit.ts";
import {
  bookBib,
  connectZotero,
  fakeZoteroOrigin,
  zoteroAccount,
  zoteroGrimoire,
  zoteroPassageOf,
} from "../../support/zotero/zotero-test-kit.ts";
import { doesWriteExpireRead } from "../test-database/read-cache-test-kit.ts";
import {
  citedParagraph,
  entriesOf,
  mark,
  READ,
  referenceBy,
  sync,
  THREE_BOOKS,
  tagsOf,
} from "./zotero-sync-test-kit.ts";

describe("use_case_recover_zotero_list_passage", () => {
  test("a revoked key closes marks until the owner reconnects and syncs", async () => {
    const owner = await testUser();
    const quest = await zoteroGrimoire(owner, {
      items: [
        { bib: bookBib("Austen, Jane", "Emma") },
        { bib: bookBib("Zola, Émile", "Germinal") },
      ],
      tag: READ,
    });
    const zotero = await zoteroPassageOf(owner, quest);
    const emma = referenceBy(zotero, "Austen");
    await mark(owner, quest, emma.id, true);
    await revokeZoteroKey(fakeZoteroOrigin(), quest.apiKey);

    await expect(sync(quest)).resolves.toBe("access-ended");
    await expect(readZoteroKey(owner.id)).resolves.toBeUndefined();

    const closed = await zoteroPassageOf(owner, quest);

    expect(closed).toMatchObject({
      unavailable: "access-ended",
      checkmarksShown: true,
      markable: false,
      pending: 1,
    });
    expect(entriesOf(closed)).toStrictEqual(entriesOf(zotero));
    await expect(
      mark(owner, quest, referenceBy(closed, "Zola").id, true),
    ).resolves.toBe("closed");

    await connectZotero(owner, quest.account, true);

    await expect(sync(quest)).resolves.toBe("synced");

    const restored = await zoteroPassageOf(owner, quest);

    expect(restored).toMatchObject({ unavailable: undefined, markable: true });
    expect(referenceBy(restored, "Austen").checked).toBe(true);
    await expect(
      mark(owner, quest, referenceBy(restored, "Zola").id, true),
    ).resolves.toBe("saved");
  });

  test("a sync that reads the collection again but fails to send reopens the list", async () => {
    const owner = await testUser();
    const quest = await zoteroGrimoire(owner, {
      items: THREE_BOOKS,
      tag: READ,
    });
    const zotero = await zoteroPassageOf(owner, quest);
    await mark(owner, quest, referenceBy(zotero, "Austen").id, true);
    await mark(owner, quest, referenceBy(zotero, "Zola").id, true);
    await disconnectZotero(owner.id);

    expect((await zoteroPassageOf(owner, quest)).unavailable).toBe(
      "access-ended",
    );

    await connectZotero(owner, quest.account, true);
    await failZoteroAfter(fakeZoteroOrigin(), quest.account.zoteroUserId, 1);

    await expect(sync(quest)).resolves.toBe("zotero-unavailable");
    await expect(zoteroPassageOf(owner, quest)).resolves.toMatchObject({
      unavailable: undefined,
      markable: true,
      pending: 1,
    });
  });

  test("disconnecting, another account or a deleted collection make the list unavailable", async () => {
    expect.hasAssertions();

    const [owner, member] = await Promise.all([testUser(), testUser()]);
    const quest = await zoteroGrimoire(owner, {
      items: [{ bib: bookBib("Austen, Jane", "Emma") }],
      tag: READ,
    });
    const origin = fakeZoteroOrigin();
    const emma = referenceBy(await zoteroPassageOf(owner, quest), "Austen");
    const readEssay = await citedParagraph(quest, [
      { id: emma.id, ownText: "Austen 7" },
    ]);
    await mark(owner, quest, emma.id, true);
    await addMember(owner, quest.questId, member);

    await expect(
      doesWriteExpireRead(
        () => zoteroPassageOf(member, quest),
        () => disconnectZotero(owner.id),
      ),
    ).resolves.toBe(true);
    expect((await zoteroPassageOf(member, quest)).unavailable).toBe(
      "access-ended",
    );
    await expect(sync(quest)).resolves.toBe("access-ended");

    await connectZotero(owner, await zoteroAccount(), true);

    await expect(sync(quest)).resolves.toBe("other-account");
    expect((await zoteroPassageOf(owner, quest)).unavailable).toBe(
      "other-account",
    );

    await connectZotero(owner, quest.account, true);
    await deleteZoteroCollection(
      origin,
      quest.account.zoteroUserId,
      quest.collectionKey,
    );

    await expect(sync(quest)).resolves.toBe("collection-missing");

    const missing = await zoteroPassageOf(owner, quest);

    expect(missing).toMatchObject({
      unavailable: "collection-missing",
      pending: 1,
    });
    expect(entriesOf(missing)).toStrictEqual([
      "Austen, Jane. Emma. Example Press, 2020.",
    ]);

    // Removing the list drops its pending change and leaves Zotero alone.
    await expect(
      doesWriteExpireRead(readEssay, async () => {
        await expect(
          removeZoteroPassage(owner.id, quest.questId, quest.listId),
        ).resolves.toBe("removed");
      }),
    ).resolves.toBe(true);

    const essay = await readEssay();

    expect(essay?.collections).toStrictEqual([]);
    expect(essay?.current?.citations).toMatchObject([
      { referenceId: null, text: "Austen 7", entry: emma.entry },
    ]);
    expect(
      (await readPassages(owner.id, quest.questId)).map(({ id }) => id),
    ).not.toContain(quest.listId);
    await expect(
      zoteroTagWrites(origin, quest.account.zoteroUserId),
    ).resolves.toStrictEqual([]);
    await expect(tagsOf(quest, quest.itemKeys[0] ?? "")).resolves.toStrictEqual(
      [],
    );
  });
});
