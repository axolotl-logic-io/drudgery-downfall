import { describe, expect, test } from "vitest";
import { spyOnErrorLog } from "#tests/runners/vitest/server/shared/error-log-test-kit.ts";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { withOtherSessionSecret } from "#tests/runners/vitest/server/shared/session-secret-test-kit.ts";
import { readPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { steerZotero } from "#tests/shared/zotero/fake-zotero-test-kit.ts";
import {
  connectZotero,
  zoteroGoal,
  zoteroPassageOf,
  zoteroUsername,
} from "#tests/shared/zotero/zotero-test-kit.ts";
import { disconnectZotero } from "@/server/features/zotero/zotero-connection.ts";
import { readZoteroSetup } from "@/server/features/zotero/zotero-connection-reads.ts";
import { removeZoteroPassage } from "@/server/features/zotero/zotero-passage-writes.ts";
import { readZoteroKey } from "@/server/features/zotero/zotero-sealed-keys.ts";
import {
  citedParagraph,
  entriesOf,
  referenceBy,
  sharedZoteroGoal,
  sync,
  TWO_BOOKS,
} from "./zotero-sync-test-kit.ts";

describe("a Zotero List passage that can't reach its collection", () => {
  test("a revoked key ends the connection until the owner reconnects and syncs", async () => {
    const owner = await testUser();
    const goal = await zoteroGoal(owner, { items: TWO_BOOKS });
    const { username } = goal;
    const { references } = await zoteroPassageOf(owner, goal);
    await steerZotero(username, { kind: "revoke-keys" });

    await expect(sync(goal)).resolves.toStrictEqual({ kind: "access-ended" });
    await expect(readZoteroKey(owner.id)).resolves.toBeUndefined();
    await expect(zoteroPassageOf(owner, goal)).resolves.toMatchObject({
      unavailable: "access-ended",
      lastSyncProblem: "access-ended",
      references,
    });

    await connectZotero(owner, username);

    await expect(sync(goal)).resolves.toStrictEqual({ kind: "saved" });
    await expect(zoteroPassageOf(owner, goal)).resolves.toMatchObject({
      unavailable: null,
      references,
    });
  });

  test("a key the site can't open any more stays stored until the owner reconnects", async () => {
    const owner = await testUser();
    const goal = await zoteroGoal(owner, { items: TWO_BOOKS });
    const { username } = goal;
    spyOnErrorLog();
    await withOtherSessionSecret(async () => {
      await expect(readZoteroSetup(owner.id)).resolves.toStrictEqual({
        kind: "not-connected",
      });
      await expect(sync(goal)).resolves.toStrictEqual({ kind: "access-ended" });
      await expect(zoteroPassageOf(owner, goal)).resolves.toMatchObject({
        unavailable: "access-ended",
      });
      await expect(
        doesWriteExpireRead(
          () => zoteroPassageOf(owner, goal),
          async () => {
            await expect(disconnectZotero(owner.id)).resolves.toBe("key-unreadable");
          },
        ),
      ).resolves.toBe(true);
    });

    await expect(readZoteroKey(owner.id)).resolves.toMatchObject({
      username,
    });

    await withOtherSessionSecret(async () => {
      await connectZotero(owner, username);

      await expect(sync(goal)).resolves.toStrictEqual({ kind: "saved" });
      await expect(disconnectZotero(owner.id)).resolves.toBe("disconnected");
    });
  });

  test("disconnecting, another account or a deleted collection make the passage unavailable", async () => {
    const { goal, member } = await sharedZoteroGoal({
      items: TWO_BOOKS,
    });
    const { owner, username, goalId, passageId, collectionKey } = goal;
    const { references } = await zoteroPassageOf(owner, goal);
    const emma = await referenceBy(goal, "Austen");
    const readEssay = await citedParagraph(goal, [{ id: emma.id, ownText: "Austen 7" }]);

    await expect(
      doesWriteExpireRead(
        () => zoteroPassageOf(member, goal),
        () => disconnectZotero(owner.id),
      ),
    ).resolves.toBe(true);
    expect((await zoteroPassageOf(member, goal)).unavailable).toBe("access-ended");
    await expect(sync(goal)).resolves.toStrictEqual({ kind: "access-ended" });

    await connectZotero(owner, zoteroUsername());

    await expect(sync(goal)).resolves.toStrictEqual({ kind: "other-account" });
    expect((await zoteroPassageOf(owner, goal)).unavailable).toBe("other-account");

    await connectZotero(owner, username);
    await steerZotero(username, { kind: "delete-collection", collectionKey });

    await expect(sync(goal)).resolves.toStrictEqual({ kind: "collection-missing" });

    const missing = await zoteroPassageOf(owner, goal);

    expect(missing.unavailable).toBe("collection-missing");
    expect(entriesOf(missing)).toStrictEqual(entriesOf({ references }));

    await expect(
      doesWriteExpireRead(readEssay, async () => {
        await expect(removeZoteroPassage(owner.id, goalId, passageId)).resolves.toStrictEqual({
          kind: "saved",
        });
      }),
    ).resolves.toBe(true);

    const essay = await readEssay();

    expect(essay?.collections).toStrictEqual([]);
    expect(essay?.current?.citations).toMatchObject([
      { referenceId: null, text: "Austen 7", entry: emma.entry },
    ]);
    expect((await readPassages(owner.id, goalId)).map(({ id }) => id)).not.toContain(passageId);
  });
});
