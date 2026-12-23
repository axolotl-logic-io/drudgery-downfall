// Connecting Zotero and adding List passages from it, against the test
// database and the run's fake Zotero (test/support/zotero/fake-zotero.ts).
import { describe, expect, test } from "vitest";
import { listQuickAddGrimoires } from "@/actions/features/passages/quick-add-actions.ts";
import { GET as zoteroCallback } from "@/app/api/zotero/callback/route.ts";
import { HTTP_STATUS } from "@/constants/shared/http-status.ts";
import { PASSAGE_ID } from "@/domain/features/passages/passage.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import {
  beginZoteroConnection,
  disconnectZotero,
} from "@/server/features/zotero/zotero-connection.ts";
import { readZoteroSetup } from "@/server/features/zotero/zotero-connection-reads.ts";
import { readZoteroKey } from "@/server/features/zotero/zotero-key-reads.ts";
import { importZoteroCollection } from "@/server/features/zotero/zotero-sync.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import { readPassages } from "../../support/test-database/page-reads-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import {
  addZoteroCollection,
  addZoteroItem,
  answerZoteroAuthorization,
  isZoteroKeyLive,
} from "../../support/zotero/fake-zotero-kit.ts";
import {
  bookBib,
  connectZotero,
  fakeZoteroOrigin,
  zoteroAccount,
  zoteroGrimoire,
  zoteroPassageOf,
} from "../../support/zotero/zotero-test-kit.ts";
import {
  requestWithSession,
  signIn,
} from "../test-database/session-test-kit.ts";
import { entriesOf, READ, THREE_BOOKS } from "./zotero-sync-test-kit.ts";

const SITE = "http://localhost:3494";
const ITEM_PAGE = /\/items\/[A-Z0-9]{8}$/u;

describe("connecting Zotero and adding a List passage", () => {
  test("use_case_connect_zotero", async () => {
    const owner = await testUser();
    const account = await zoteroAccount();
    const origin = fakeZoteroOrigin();

    await expect(readZoteroSetup(owner.id)).resolves.toStrictEqual({
      kind: "not-connected",
    });

    // Declining on Zotero's page returns to setup, which offers Connect again.
    const started = await beginZoteroConnection(owner.id, {
      origin: SITE,
      returnTo: "/grimoires/a-quest?section=zotero",
      write: false,
    });
    requireTestCondition(started.kind === "authorize", started.kind);
    const declined = await answerZoteroAuthorization(
      started.url,
      account.username,
      "deny",
    );

    expect(declined.origin + declined.pathname).toBe(
      `${SITE}/api/zotero/callback`,
    );

    await signIn(owner);
    const back = await zoteroCallback(requestWithSession(declined.toString()));

    expect(back.status).toBe(HTTP_STATUS.seeOther);

    const returned = new URL(back.headers.get("location") ?? "");

    expect(returned.pathname).toBe("/grimoires/a-quest");
    expect(returned.searchParams.get("section")).toBe("zotero");
    expect(returned.searchParams.get("zotero")).toBe("failed");
    await expect(readZoteroKey(owner.id)).resolves.toBeUndefined();

    // Accepting connects the account and lists its collections, nested.
    const first = await connectZotero(owner, account, false);

    await expect(readZoteroKey(owner.id)).resolves.toMatchObject({
      username: account.username,
      writeAccess: false,
    });

    const parent = await addZoteroCollection(
      origin,
      account.zoteroUserId,
      "Sources",
    );
    await addZoteroCollection(origin, account.zoteroUserId, "Primary", parent);
    await addZoteroCollection(origin, account.zoteroUserId, "Articles");

    await expect(readZoteroSetup(owner.id)).resolves.toMatchObject({
      kind: "connected",
      connection: { username: account.username, writeAccess: false },
      collections: [
        { name: "Articles", children: [] },
        { name: "Sources", children: [{ name: "Primary", children: [] }] },
      ],
    });

    // Connecting again for write access revokes the earlier key at Zotero.
    const second = await connectZotero(owner, account, true);

    await expect(isZoteroKeyLive(origin, first)).resolves.toBe(false);
    await expect(readZoteroKey(owner.id)).resolves.toMatchObject({
      writeAccess: true,
    });

    // Disconnecting revokes the key too.
    await disconnectZotero(owner.id);

    await expect(isZoteroKeyLive(origin, second)).resolves.toBe(false);
    await expect(readZoteroSetup(owner.id)).resolves.toStrictEqual({
      kind: "not-connected",
    });
  });

  test("the Zotero callback sends a signed-out visitor to sign in", async () => {
    const response = await zoteroCallback(
      new Request("http://localhost/api/zotero/callback?oauth_token=abc"),
    );

    expect(response.status).toBe(HTTP_STATUS.seeOther);
    expect(new URL(response.headers.get("location") ?? "").pathname).toBe(
      "/login",
    );
  });

  test("use_case_create_zotero_list_passage", async () => {
    const owner = await testUser();
    const quest = await zoteroGrimoire(owner, {
      items: [
        ...THREE_BOOKS,
        { bib: "A note", itemType: "note" },
        { bib: "An attachment", itemType: "attachment" },
      ],
    });
    const zotero = await zoteroPassageOf(owner, quest);

    expect(zotero.list).toMatchObject({
      name: "Reading",
      type: "zotero-collection",
    });
    // One entry per bibliographic item, in Works Cited order, with italics.
    expect(entriesOf(zotero)).toStrictEqual([
      "Austen, Jane. Emma. Example Press, 2020.",
      "Morrison, Toni. Beloved. Example Press, 2020.",
      "Zola, Émile. Germinal. Example Press, 2020.",
    ]);
    expect(zotero.references[0]?.entry).toContainEqual({
      text: "Emma",
      italic: true,
    });
    expect(zotero.references[0]?.href).toMatch(ITEM_PAGE);
    expect(zotero).toMatchObject({
      checkmarkTag: undefined,
      checkmarksShown: false,
      markable: false,
      pending: 0,
      unavailable: undefined,
    });

    const passages = await readPassages(owner.id, quest.questId);

    expect(passages.at(-1)?.id).toBe(quest.listId);

    // The list takes no new tasks and stays out of Quick Add.
    expect(
      (
        await writePassageContents(owner.id, quest.questId, quest.listId, {
          kind: "add",
          text: "A new task",
        })
      ).result,
    ).toBe("missing");

    await signIn(owner);
    const [target] = (await listQuickAddGrimoires()).filter(
      ({ id }) => id === quest.questId,
    );

    requireTestCondition(
      target !== undefined,
      "Quest is missing from Quick Add",
    );

    expect(target.passages.map(({ id }) => id)).not.toContain(quest.listId);

    // An empty collection makes an empty list; a subcollection its own list.
    const origin = fakeZoteroOrigin();
    const { zoteroUserId } = quest.account;
    const empty = await addZoteroCollection(origin, zoteroUserId, "Later");
    const nested = await addZoteroCollection(
      origin,
      zoteroUserId,
      "Chapter 1",
      quest.collectionKey,
    );
    await addZoteroItem(origin, zoteroUserId, {
      collections: [nested],
      bib: bookBib("Baldwin, James", "Giovanni's Room"),
    });
    const emptyPassage = PASSAGE_ID.parse(
      await importZoteroCollection(owner.id, quest.questId, {
        collectionKey: empty,
        checkmarkTag: undefined,
      }),
    );
    const nestedPassage = PASSAGE_ID.parse(
      await importZoteroCollection(owner.id, quest.questId, {
        collectionKey: nested,
        checkmarkTag: undefined,
      }),
    );
    const [, , ...added] = await readPassages(owner.id, quest.questId);

    expect(added.map(({ name }) => name)).toStrictEqual([
      "Reading",
      "Later",
      "Chapter 1",
    ]);
    expect(
      entriesOf(
        await zoteroPassageOf(owner, {
          questId: quest.questId,
          listId: nestedPassage,
        }),
      ),
    ).toStrictEqual(["Baldwin, James. Giovanni's Room. Example Press, 2020."]);
    expect(
      (
        await zoteroPassageOf(owner, {
          questId: quest.questId,
          listId: emptyPassage,
        })
      ).references,
    ).toStrictEqual([]);

    // A checkable list needs write access, and a missing collection fails.
    await connectZotero(owner, quest.account, false);

    await expect(
      importZoteroCollection(owner.id, quest.questId, {
        collectionKey: empty,
        checkmarkTag: READ,
      }),
    ).resolves.toBe("no-write-access");
    await expect(
      importZoteroCollection(owner.id, quest.questId, {
        collectionKey: "ZZZZZZZZ",
        checkmarkTag: undefined,
      }),
    ).resolves.toBe("collection-missing");
    await expect(readPassages(owner.id, quest.questId)).resolves.toHaveLength(
      passages.length + 2,
    );
  });
});
