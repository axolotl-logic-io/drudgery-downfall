// Zotero List passages whose collection Zotero no longer shows, against the test
// database and the run's fake Zotero (test/support/zotero/fake-zotero.ts):
// what makes them unavailable and what makes them available again.
import { describe, expect, test } from "vitest";
import { disconnectZotero } from "@/server/features/zotero/zotero-connection.ts";
import { removeZoteroPassage } from "@/server/features/zotero/zotero-passage-writes.ts";
import { readZoteroKey } from "@/server/features/zotero/zotero-sealed-keys.ts";
import { readPassages } from "../../support/test-database/page-reads-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import { steerZotero } from "../../support/zotero/fake-zotero-kit.ts";
import {
  connectZotero,
  zoteroGrimoire,
  zoteroPassageOf,
  zoteroUsername,
} from "../../support/zotero/zotero-test-kit.ts";
import { doesWriteExpireRead } from "../test-database/read-cache-test-kit.ts";
import {
  citedParagraph,
  entriesOf,
  referenceBy,
  sharedZoteroGrimoire,
  sync,
  TWO_BOOKS,
} from "./zotero-sync-test-kit.ts";

describe("use_case_recover_zotero_list_passage", () => {
  test("a revoked key ends the connection until the owner reconnects and syncs", async () => {
    const owner = await testUser();
    const quest = await zoteroGrimoire(owner, { items: TWO_BOOKS });
    const { username } = quest;
    const { references } = await zoteroPassageOf(owner, quest);
    await steerZotero(username, { kind: "revoke-keys" });

    await expect(sync(quest)).resolves.toBe("access-ended");
    await expect(readZoteroKey(owner.id)).resolves.toBeUndefined();
    await expect(zoteroPassageOf(owner, quest)).resolves.toMatchObject({
      unavailable: "access-ended",
      lastSync: { kind: "failed", problem: "access-ended" },
      references,
    });

    await connectZotero(owner, username);

    await expect(sync(quest)).resolves.toBe("synced");
    await expect(zoteroPassageOf(owner, quest)).resolves.toMatchObject({
      unavailable: undefined,
      references,
    });
  });

  test("disconnecting, another account or a deleted collection make the list unavailable", async () => {
    expect.hasAssertions();

    const { quest, member } = await sharedZoteroGrimoire({ items: TWO_BOOKS });
    const { owner, username, questId, listId, collectionKey } = quest;
    const { references } = await zoteroPassageOf(owner, quest);
    const emma = await referenceBy(quest, "Austen");
    const readEssay = await citedParagraph(quest, [
      { id: emma.id, ownText: "Austen 7" },
    ]);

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

    await connectZotero(owner, zoteroUsername());

    await expect(sync(quest)).resolves.toBe("other-account");
    expect((await zoteroPassageOf(owner, quest)).unavailable).toBe(
      "other-account",
    );

    await connectZotero(owner, username);
    await steerZotero(username, { kind: "delete-collection", collectionKey });

    await expect(sync(quest)).resolves.toBe("collection-missing");

    const missing = await zoteroPassageOf(owner, quest);

    expect(missing.unavailable).toBe("collection-missing");
    expect(entriesOf(missing)).toStrictEqual(entriesOf({ references }));

    // Removing the list keeps the text of the citations from it.
    await expect(
      doesWriteExpireRead(readEssay, async () => {
        await expect(
          removeZoteroPassage(owner.id, questId, listId),
        ).resolves.toBe("removed");
      }),
    ).resolves.toBe(true);

    const essay = await readEssay();

    expect(essay?.collections).toStrictEqual([]);
    expect(essay?.current?.citations).toMatchObject([
      { referenceId: null, text: "Austen 7", entry: emma.entry },
    ]);
    expect(
      (await readPassages(owner.id, questId)).map(({ id }) => id),
    ).not.toContain(listId);
  });
});
