import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import { spyOnErrorLog } from "#tests/runners/vitest/server/shared/error-log-test-kit.ts";
import {
  requestWithSession,
  signIn,
} from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { sampleGrimoireId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { readPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import {
  answerZoteroAuthorization,
  fakeZoteroOrigin,
  isZoteroKeyLive,
  steerZotero,
} from "#tests/shared/zotero/fake-zotero-test-kit.ts";
import {
  bookBib,
  connectZotero,
  importPassage,
  zoteroGrimoire,
  zoteroPassageOf,
  zoteroUsername,
} from "#tests/shared/zotero/zotero-test-kit.ts";
import { listQuickAddGrimoiresAction } from "@/actions/features/quick-add/quick-add-actions.ts";
import { GET as zoteroCallback } from "@/app/api/zotero/callback/route.ts";
import SignInPage from "@/app/login/page.tsx";
import { HTTP_STATUS } from "@/constants/shared/http-status.ts";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import {
  beginZoteroConnection,
  disconnectZotero,
} from "@/server/features/zotero/zotero-connection.ts";
import { readZoteroSetup } from "@/server/features/zotero/zotero-connection-reads.ts";
import { readZoteroKey } from "@/server/features/zotero/zotero-sealed-keys.ts";
import { importZoteroCollection } from "@/server/features/zotero/zotero-sync.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { entriesOf, THREE_BOOKS } from "./zotero-sync-test-kit.ts";

const SITE = "http://localhost:3494";
const ITEM_PAGE = /\/items\/[A-Z0-9]{8}$/u;

async function signInPageHtml(zotero: string): Promise<string> {
  return renderToStaticMarkup(
    await SignInPage({
      params: Promise.resolve({}),
      searchParams: Promise.resolve({ zotero }),
    }),
  );
}

describe("connecting Zotero and adding a Zotero List passage", () => {
  test("declining connects nothing, accepting lists the account's collections, and reconnecting or disconnecting revokes the earlier key", async () => {
    const owner = await testUser();
    const username = zoteroUsername();
    const grimoireId = sampleGrimoireId();

    await expect(readZoteroSetup(owner.id)).resolves.toStrictEqual({
      kind: "not-connected",
    });

    // Declining on Zotero's page returns to setup, which offers Connect again.
    const started = await beginZoteroConnection(owner.id, {
      origin: SITE,
      grimoireId,
      section: "zotero",
    });
    requireTestCondition(started.kind === "authorize", started.kind);
    const declined = await answerZoteroAuthorization(
      started.url,
      username,
      "deny",
    );

    expect(declined.origin + declined.pathname).toBe(
      `${SITE}/api/zotero/callback`,
    );

    await signIn(owner);
    const requests = vi.spyOn(globalThis, "fetch");
    const back = await zoteroCallback(requestWithSession(declined.toString()));

    expect(requests).not.toHaveBeenCalled();
    requests.mockRestore();
    expect(back.status).toBe(HTTP_STATUS.seeOther);

    const returned = new URL(back.headers.get("location") ?? "");

    expect(returned.pathname).toBe(`/grimoires/${grimoireId}`);
    expect(returned.searchParams.get("section")).toBe("zotero");
    expect(returned.searchParams.get("zotero")).toBe("failed");
    await expect(readZoteroKey(owner.id)).resolves.toBeUndefined();

    // Accepting connects the account and lists its collections, nested.
    const first = await connectZotero(owner, username);

    await expect(readZoteroKey(owner.id)).resolves.toMatchObject({ username });

    const parent = await steerZotero(username, {
      kind: "add-collection",
      name: "Sources",
    });
    await steerZotero(username, {
      kind: "add-collection",
      name: "Primary",
      parent,
    });
    await steerZotero(username, { kind: "add-collection", name: "Articles" });

    await expect(readZoteroSetup(owner.id)).resolves.toMatchObject({
      kind: "connected",
      connection: { username },
      collections: [
        { name: "Articles", children: [] },
        { name: "Sources", children: [{ name: "Primary", children: [] }] },
      ],
    });

    // Connecting again revokes the earlier key at Zotero.
    const second = await connectZotero(owner, username);

    await expect(isZoteroKeyLive(first)).resolves.toBe(false);
    await expect(isZoteroKeyLive(second)).resolves.toBe(true);

    // Disconnecting revokes the key too.
    await disconnectZotero(owner.id);

    await expect(isZoteroKeyLive(second)).resolves.toBe(false);
    await expect(readZoteroSetup(owner.id)).resolves.toStrictEqual({
      kind: "not-connected",
    });
  });

  test("the Zotero callback sends the user to their grimoires when the site itself fails", async () => {
    await signIn(await testUser());
    spyOnErrorLog();
    vi.spyOn(getDb(), "transaction").mockRejectedValueOnce(
      Object.assign(new Error("connect ECONNREFUSED"), {
        code: "ECONNREFUSED",
      }),
    );
    const response = await zoteroCallback(
      requestWithSession(
        `${SITE}/api/zotero/callback?oauth_token=abc&oauth_verifier=def`,
      ),
    );

    expect(response.headers.get("location")).toBe(
      `${SITE}/grimoires?zotero=site-fault`,
    );
  });

  test("the Zotero callback sends a signed-out visitor to sign in, which says to connect again", async () => {
    const response = await zoteroCallback(
      new Request("http://localhost/api/zotero/callback?oauth_token=abc"),
    );

    expect(response.status).toBe(HTTP_STATUS.seeOther);
    expect(response.headers.get("location")).toBe(
      "http://localhost/login?zotero=signed-out",
    );
    await expect(signInPageHtml("signed-out")).resolves.toContain(
      ZOTERO_COPY.setup.signedOut,
    );
    await expect(signInPageHtml("other")).resolves.not.toContain(
      ZOTERO_COPY.setup.signedOut,
    );
  });

  test("setup says that a library has too many collections to list", async () => {
    const owner = await testUser();
    await connectZotero(owner, zoteroUsername());
    spyOnErrorLog();
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      Response.json([], {
        headers: [
          ["Last-Modified-Version", "1"],
          ["Total-Results", "10001"],
        ],
      }),
    );

    await expect(readZoteroSetup(owner.id)).resolves.toMatchObject({
      kind: "connected",
      collections: "too-many",
    });
  });

  // So a sync or a connection that passes a test only read Zotero.
  test("the fake Zotero refuses writes, and a request for more than reading", async () => {
    const owner = await testUser();
    const apiKey = await connectZotero(owner, zoteroUsername());
    const write = await fetch(`${fakeZoteroOrigin()}/users/1/items`, {
      method: "POST",
      headers: [
        ["Zotero-API-Version", "3"],
        ["Zotero-API-Key", apiKey],
      ],
    });

    expect(write.status).toBe(HTTP_STATUS.internalServerError);

    const started = await beginZoteroConnection(owner.id, {
      origin: SITE,
      grimoireId: sampleGrimoireId(),
      section: "zotero",
    });
    requireTestCondition(started.kind === "authorize", started.kind);
    const wider = new URL(started.url);
    wider.searchParams.set("write_access", "1");

    expect((await fetch(wider)).status).toBe(HTTP_STATUS.internalServerError);
  });

  test("a collection becomes a passage of its works in Works Cited order, which takes no tasks and stays out of Quick Add", async () => {
    const owner = await testUser();
    const grimoire = await zoteroGrimoire(owner, {
      items: [
        ...THREE_BOOKS,
        { bib: "A note", itemType: "note" },
        { bib: "An attachment", itemType: "attachment" },
      ],
    });
    const zotero = await zoteroPassageOf(owner, grimoire);

    expect(zotero.passage).toMatchObject({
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
      checkable: false,
      unavailable: null,
    });

    const passages = await readPassages(owner.id, grimoire.grimoireId);

    expect(passages.at(-1)?.id).toBe(grimoire.passageId);

    // The passage takes no new tasks and stays out of Quick Add.
    expect(
      (
        await writePassageContents(
          owner.id,
          grimoire.grimoireId,
          grimoire.passageId,
          {
            kind: "add",
            text: "A new task",
          },
        )
      ).kind,
    ).toBe("missing");

    await signIn(owner);
    const listed = await listQuickAddGrimoiresAction();
    requireTestCondition(listed.kind === "saved", listed.kind);
    const target = listed.grimoires.find(
      ({ id }) => id === grimoire.grimoireId,
    );

    requireTestCondition(
      target !== undefined,
      "Grimoire is missing from Quick Add",
    );

    expect(target.passages.map(({ id }) => id)).not.toContain(
      grimoire.passageId,
    );

    // An empty collection makes an empty passage; a subcollection its own
    // passage.
    const { username } = grimoire;
    const empty = await steerZotero(username, {
      kind: "add-collection",
      name: "Later",
    });
    const nested = await steerZotero(username, {
      kind: "add-collection",
      name: "Chapter 1",
      parent: grimoire.collectionKey,
    });
    await steerZotero(username, {
      kind: "add-item",
      item: {
        bib: bookBib("Baldwin, James", "Giovanni's Room"),
        collections: [nested],
      },
    });
    const emptyPassage = await importPassage(owner.id, grimoire.grimoireId, {
      collectionKey: empty,
      checkable: true,
    });
    const nestedPassage = await importPassage(owner.id, grimoire.grimoireId, {
      collectionKey: nested,
      checkable: false,
    });
    const [, , ...added] = await readPassages(owner.id, grimoire.grimoireId);

    expect(added.map(({ name }) => name)).toStrictEqual([
      "Reading",
      "Later",
      "Chapter 1",
    ]);
    expect(
      entriesOf(
        await zoteroPassageOf(owner, {
          grimoireId: grimoire.grimoireId,
          passageId: nestedPassage,
        }),
      ),
    ).toStrictEqual(["Baldwin, James. Giovanni's Room. Example Press, 2020."]);
    await expect(
      zoteroPassageOf(owner, {
        grimoireId: grimoire.grimoireId,
        passageId: emptyPassage,
      }),
    ).resolves.toMatchObject({ checkable: true, references: [] });

    // A missing collection adds nothing.
    await expect(
      importZoteroCollection(owner.id, grimoire.grimoireId, {
        collectionKey: "ZZZZZZZZ",
        checkable: false,
      }),
    ).resolves.toStrictEqual({
      kind: "problem",
      problem: "collection-missing",
    });
    await expect(
      readPassages(owner.id, grimoire.grimoireId),
    ).resolves.toHaveLength(passages.length + 2);
  });
});
