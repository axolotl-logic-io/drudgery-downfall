// Connections to Zotero, and lists added from it, that meet each other in the
// database: each test holds a row until the writes wait for it, and then lets
// them go on.
import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { PASSAGE_ID } from "@/domain/features/passages/passage.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import {
  saveZoteroAuthorization,
  saveZoteroConnection,
  takeZoteroAuthorization,
  takeZoteroConnection,
} from "@/server/features/zotero/zotero-connection-writes.ts";
import { readZoteroKey } from "@/server/features/zotero/zotero-key-reads.ts";
import { saveZoteroPassageSettings } from "@/server/features/zotero/zotero-settings-writes.ts";
import { importZoteroCollection } from "@/server/features/zotero/zotero-sync.ts";
import { getDb, type Transaction } from "@/server/shared/db/client.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";
import {
  zoteroAuthorizations,
  zoteroConnections,
  zoteroPassages,
} from "@/server/shared/db/tables/zotero.ts";
import {
  lockAccount,
  lockGrimoire,
  writeWhileHeld,
} from "../../support/test-database/lock-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import { addZoteroCollection } from "../../support/zotero/fake-zotero-kit.ts";
import {
  fakeZoteroOrigin,
  zoteroGrimoire,
} from "../../support/zotero/zotero-test-kit.ts";
import { TWO_BOOKS } from "./zotero-sync-test-kit.ts";

const ACCESS = { zoteroUserId: "123", username: "reader", write: true };

async function holdConnection(tx: Transaction, owner: UserId): Promise<void> {
  await tx
    .select({ id: zoteroConnections.userId })
    .from(zoteroConnections)
    .where(eq(zoteroConnections.userId, owner))
    .for("update");
}

// The places of the quest's lists, in their order.
function placesIn(
  questId: GrimoireId,
): Promise<{ position: number; pinned: number | null }[]> {
  return getDb()
    .select({ position: passages.position, pinned: passages.pinnedPosition })
    .from(passages)
    .where(eq(passages.questId, questId))
    .orderBy(passages.position);
}

function saved(value: unknown): PromiseSettledResult<unknown> {
  return { status: "fulfilled", value };
}

describe("new Zotero List passages at the same time", () => {
  test("two lists take two places, and one name goes to the first", async () => {
    const { owner, account, questId } = await zoteroGrimoire(await testUser(), {
      items: TWO_BOOKS,
    });
    const [first, second] = await Promise.all(
      ["Floods", "Droughts"].map((name) =>
        addZoteroCollection(fakeZoteroOrigin(), account.zoteroUserId, name),
      ),
    );
    function importFrom(collectionKey = ""): Promise<unknown> {
      return importZoteroCollection(owner.id, questId, {
        collectionKey,
        checkmarkTag: undefined,
      });
    }
    // In a quest with no lists, the first one is pinned.
    await getDb().delete(passages).where(eq(passages.questId, questId));

    const [floods, droughts, again] = await writeWhileHeld(
      async (tx, startWrites) => {
        await lockGrimoire(tx, questId);
        await startWrites();
      },
      () => importFrom(first),
      () => importFrom(second),
      () => importFrom(first),
    );

    expect([floods, droughts]).toStrictEqual([
      saved(expect.toSatisfy((id) => PASSAGE_ID.safeParse(id).success)),
      saved(expect.toSatisfy((id) => PASSAGE_ID.safeParse(id).success)),
    ]);
    expect(again).toMatchObject({
      value: { kind: "name-taken", passageName: "Floods" },
    });
    await expect(placesIn(questId)).resolves.toStrictEqual([
      { position: 0, pinned: 0 },
      { position: 1, pinned: null },
    ]);
  });
});

describe("settings of Zotero Lists at the same time", () => {
  test("one name goes to the first list, and one list keeps the last settings", async () => {
    const { owner, account, questId } = await zoteroGrimoire(await testUser(), {
      items: TWO_BOOKS,
      write: true,
    });
    const [floods, droughts] = await Promise.all(
      ["Floods", "Droughts"].map(async (name) => {
        const collectionKey = await addZoteroCollection(
          fakeZoteroOrigin(),
          account.zoteroUserId,
          name,
        );
        return PASSAGE_ID.parse(
          await importZoteroCollection(owner.id, questId, {
            collectionKey,
            checkmarkTag: undefined,
          }),
        );
      }),
    );
    function save(
      listId: typeof floods,
      name: string,
      checkmarkTag?: string,
    ): Promise<unknown> {
      return saveZoteroPassageSettings(
        owner.id,
        { questId, listId: PASSAGE_ID.parse(listId) },
        { name, checkmarkTag },
      );
    }

    const [first, second, third] = await writeWhileHeld(
      async (tx, startWrites) => {
        await lockGrimoire(tx, questId);
        await startWrites();
      },
      () => save(floods, "Rivers", "read"),
      () => save(droughts, "Rivers"),
      () => save(floods, "Lakes"),
    );

    expect([first, third]).toStrictEqual([saved("saved"), saved("saved")]);
    expect(second).toMatchObject({
      value: { kind: "name-taken", passageName: "Rivers" },
    });
    await expect(
      getDb()
        .select({ name: passages.name, tag: zoteroPassages.checkmarkTag })
        .from(passages)
        .innerJoin(zoteroPassages, eq(zoteroPassages.listId, passages.id))
        .where(eq(passages.id, PASSAGE_ID.parse(floods))),
    ).resolves.toStrictEqual([{ name: "Lakes", tag: null }]);
  });
});

describe("a Zotero connection's writes at the same time", () => {
  test("two first connections answer the key that was replaced", async () => {
    const { id: owner } = await testUser();

    await expect(
      writeWhileHeld(
        async (tx, startWrites) => {
          await lockAccount(tx, owner);
          await startWrites();
        },
        () => saveZoteroConnection(owner, "key-one", ACCESS),
        () => saveZoteroConnection(owner, "key-two", ACCESS),
      ),
    ).resolves.toStrictEqual([saved(undefined), saved("key-one")]);
    await expect(readZoteroKey(owner)).resolves.toMatchObject({
      apiKey: "key-two",
    });
  });

  test("two later connections answer every key that was replaced", async () => {
    const { id: owner } = await testUser();
    await saveZoteroConnection(owner, "key-one", ACCESS);

    await expect(
      writeWhileHeld(
        async (tx, startWrites) => {
          await holdConnection(tx, owner);
          await startWrites();
        },
        () => saveZoteroConnection(owner, "key-two", ACCESS),
        () => saveZoteroConnection(owner, "key-three", ACCESS),
      ),
    ).resolves.toStrictEqual([saved("key-one"), saved("key-two")]);
  });

  test("a disconnection and a connection leave no key unanswered", async () => {
    const { id: owner } = await testUser();
    const { id: other } = await testUser();
    await saveZoteroConnection(other, "key-of-another", ACCESS);
    await saveZoteroConnection(owner, "key-one", ACCESS);
    async function hold(
      tx: Transaction,
      startWrites: () => Promise<void>,
    ): Promise<void> {
      await holdConnection(tx, owner);
      await startWrites();
    }

    await expect(
      writeWhileHeld(
        hold,
        () => takeZoteroConnection(owner),
        () => saveZoteroConnection(owner, "key-two", ACCESS),
      ),
    ).resolves.toStrictEqual([saved("key-one"), saved(undefined)]);
    await expect(readZoteroKey(owner)).resolves.toMatchObject({
      apiKey: "key-two",
    });

    await expect(
      writeWhileHeld(
        hold,
        () => saveZoteroConnection(owner, "key-three", ACCESS),
        () => takeZoteroConnection(owner),
      ),
    ).resolves.toStrictEqual([saved("key-two"), saved("key-three")]);
    await expect(readZoteroKey(owner)).resolves.toBeUndefined();
    await expect(readZoteroKey(other)).resolves.toMatchObject({
      apiKey: "key-of-another",
    });
  });

  test("two requests leave one, which is used once", async () => {
    const { id: owner } = await testUser();
    const [one, two] = [crypto.randomUUID(), crypto.randomUUID()];
    const request = { secret: "temporary-oauth-secret", returnTo: "/library" };

    await expect(
      writeWhileHeld(
        async (tx, startWrites) => {
          await lockAccount(tx, owner);
          await startWrites();
        },
        () => saveZoteroAuthorization(owner, { ...request, token: one }),
        () => saveZoteroAuthorization(owner, { ...request, token: two }),
      ),
    ).resolves.toStrictEqual([saved(undefined), saved(undefined)]);
    await expect(takeZoteroAuthorization(owner, one)).resolves.toBeUndefined();
    await expect(
      writeWhileHeld(
        async (tx, startWrites) => {
          await tx
            .select({ token: zoteroAuthorizations.token })
            .from(zoteroAuthorizations)
            .where(eq(zoteroAuthorizations.token, two))
            .for("update");
          await startWrites();
        },
        () => takeZoteroAuthorization(owner, two),
        () => takeZoteroAuthorization(owner, two),
      ),
    ).resolves.toStrictEqual([saved(request), saved(undefined)]);
  });
});
