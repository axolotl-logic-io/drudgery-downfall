// Zotero List passages whose collection Zotero no longer shows, against the test
// database and the run's fake Zotero (test/support/zotero/fake-zotero.ts):
// what makes them unavailable and what makes them available again.
import { describe, expect, test } from "vitest";
import { disconnectZotero } from "@/server/features/zotero/zotero-connection.ts";
import { readZoteroSetup } from "@/server/features/zotero/zotero-connection-reads.ts";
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
import { spyOnErrorLog } from "../errors/error-log-test-kit.ts";
import { doesWriteExpireRead } from "../test-database/read-cache-test-kit.ts";
import {
  citedParagraph,
  entriesOf,
  referenceBy,
  sharedZoteroGrimoire,
  sync,
  TWO_BOOKS,
  withOtherSessionSecret,
} from "./zotero-sync-test-kit.ts";

describe("a Zotero List passage that can't reach its collection", () => {
  test("a revoked key ends the connection until the owner reconnects and syncs", async () => {
    const owner = await testUser();
    const grimoire = await zoteroGrimoire(owner, { items: TWO_BOOKS });
    const { username } = grimoire;
    const { references } = await zoteroPassageOf(owner, grimoire);
    await steerZotero(username, { kind: "revoke-keys" });

    await expect(sync(grimoire)).resolves.toBe("access-ended");
    await expect(readZoteroKey(owner.id)).resolves.toBeUndefined();
    await expect(zoteroPassageOf(owner, grimoire)).resolves.toMatchObject({
      unavailable: "access-ended",
      lastSync: { kind: "failed", problem: "access-ended" },
      references,
    });

    await connectZotero(owner, username);

    await expect(sync(grimoire)).resolves.toBe("synced");
    await expect(zoteroPassageOf(owner, grimoire)).resolves.toMatchObject({
      unavailable: undefined,
      references,
    });
  });

  test("a key the site can't open any more stays stored until the owner reconnects", async () => {
    const owner = await testUser();
    const grimoire = await zoteroGrimoire(owner, { items: TWO_BOOKS });
    const { username } = grimoire;
    const log = spyOnErrorLog();
    try {
      await withOtherSessionSecret(async () => {
        await expect(readZoteroSetup(owner.id)).resolves.toStrictEqual({
          kind: "not-connected",
        });
        await expect(sync(grimoire)).resolves.toBe("access-ended");
        await expect(zoteroPassageOf(owner, grimoire)).resolves.toMatchObject({
          unavailable: "access-ended",
        });
        await expect(
          doesWriteExpireRead(
            () => zoteroPassageOf(owner, grimoire),
            async () => {
              await expect(disconnectZotero(owner.id)).resolves.toBe(
                "key-unreadable",
              );
            },
          ),
        ).resolves.toBe(true);
      });

      // The earlier secret still opens it, so nothing removed the connection.
      await expect(readZoteroKey(owner.id)).resolves.toMatchObject({
        username,
      });

      await withOtherSessionSecret(async () => {
        await connectZotero(owner, username);

        await expect(sync(grimoire)).resolves.toBe("synced");
        await expect(disconnectZotero(owner.id)).resolves.toBe("disconnected");
      });
    } finally {
      log.mockRestore();
    }
  });

  test("disconnecting, another account or a deleted collection make the passage unavailable", async () => {
    expect.hasAssertions();

    const { grimoire, member } = await sharedZoteroGrimoire({
      items: TWO_BOOKS,
    });
    const { owner, username, grimoireId, passageId, collectionKey } = grimoire;
    const { references } = await zoteroPassageOf(owner, grimoire);
    const emma = await referenceBy(grimoire, "Austen");
    const readEssay = await citedParagraph(grimoire, [
      { id: emma.id, ownText: "Austen 7" },
    ]);

    await expect(
      doesWriteExpireRead(
        () => zoteroPassageOf(member, grimoire),
        () => disconnectZotero(owner.id),
      ),
    ).resolves.toBe(true);
    expect((await zoteroPassageOf(member, grimoire)).unavailable).toBe(
      "access-ended",
    );
    await expect(sync(grimoire)).resolves.toBe("access-ended");

    await connectZotero(owner, zoteroUsername());

    await expect(sync(grimoire)).resolves.toBe("other-account");
    expect((await zoteroPassageOf(owner, grimoire)).unavailable).toBe(
      "other-account",
    );

    await connectZotero(owner, username);
    await steerZotero(username, { kind: "delete-collection", collectionKey });

    await expect(sync(grimoire)).resolves.toBe("collection-missing");

    const missing = await zoteroPassageOf(owner, grimoire);

    expect(missing.unavailable).toBe("collection-missing");
    expect(entriesOf(missing)).toStrictEqual(entriesOf({ references }));

    // Removing the passage keeps the text of the citations from it.
    await expect(
      doesWriteExpireRead(readEssay, async () => {
        await expect(
          removeZoteroPassage(owner.id, grimoireId, passageId),
        ).resolves.toBe("removed");
      }),
    ).resolves.toBe(true);

    const essay = await readEssay();

    expect(essay?.collections).toStrictEqual([]);
    expect(essay?.current?.citations).toMatchObject([
      { referenceId: null, text: "Austen 7", entry: emma.entry },
    ]);
    expect(
      (await readPassages(owner.id, grimoireId)).map(({ id }) => id),
    ).not.toContain(passageId);
  });
});
