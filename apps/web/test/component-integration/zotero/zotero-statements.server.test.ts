// How many statements each Zotero action sends, with its session check, in a
// small list and in a larger one.
import { isRedirectError } from "next/dist/client/components/redirect-error.js";
import { describe, expect, test } from "vitest";
import {
  changeZoteroReferenceAction,
  discardZoteroChangesAction,
  removeZoteroPassageAction,
  saveZoteroNoteAction,
  syncZoteroPassageAction,
} from "@/actions/features/zotero/zotero-actions.ts";
import {
  connectZoteroAction,
  createZoteroPassageAction,
  disconnectZoteroAction,
  saveZoteroPassageSettingsAction,
} from "@/actions/features/zotero/zotero-setup-actions.ts";
import { GET as zoteroCallback } from "@/app/api/zotero/callback/route.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";
import type { ZoteroReference } from "@/domain/features/zotero/zotero-passage.ts";
import { beginZoteroConnection } from "@/server/features/zotero/zotero-connection.ts";
import { saveZoteroNote } from "@/server/features/zotero/zotero-note-writes.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import { statementsOf } from "../../support/test-database/statement-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import {
  addZoteroCollection,
  addZoteroItem,
  addZoteroNote,
  answerZoteroAuthorization,
  revokeZoteroKey,
} from "../../support/zotero/fake-zotero-kit.ts";
import {
  bookBib,
  fakeZoteroOrigin,
  type ZoteroGrimoire,
  zoteroGrimoire,
  zoteroPassageOf,
} from "../../support/zotero/zotero-test-kit.ts";
import {
  requestWithSession,
  signIn,
} from "../test-database/session-test-kit.ts";
import { mark, READ, sync } from "./zotero-sync-test-kit.ts";

// How many references the list has.
const SMALL = 2;
const LARGE = 12;

// The statements of each action. All start with the session check.
const DISCONNECT = 2;
// One statement that locks or reads, and one that saves.
const WRITE = 3;
// Connecting also reads whether the user owns the quest.
const CONNECT = 4;
// Two statements before the requests to Zotero, and two after them.
const SYNC = 5;
// The sync also ends the connection.
const REFUSED_SYNC = 6;

const REDIRECT = "redirect";
const DONE = { ok: true };

interface SizedGrimoire extends ZoteroGrimoire {
  readonly first: ZoteroReference;
  readonly last: ZoteroReference;
}

// A signed-in owner's checkable list of size references, with a note from
// Zotero on each.
async function sizedGrimoire(size: number): Promise<SizedGrimoire> {
  const quest = await zoteroGrimoire(await testUser(), {
    items: Array.from({ length: size }, (_, index) => ({
      bib: bookBib(`Writer ${index}`, "Floods"),
    })),
    tag: READ,
  });
  await Promise.all(
    quest.itemKeys.map((itemKey) =>
      addZoteroNote(
        fakeZoteroOrigin(),
        quest.account.zoteroUserId,
        itemKey,
        "<p>From Zotero</p>",
      ),
    ),
  );
  requireTestCondition(
    (await sync(quest)) === "synced",
    "The notes were not read",
  );
  await signIn(quest.owner);
  const { references } = await zoteroPassageOf(quest.owner, quest);
  const first = references.at(0);
  const last = references.at(-1);
  requireTestCondition(
    first !== undefined && last !== undefined,
    "The list has no references",
  );
  return { ...quest, first, last };
}

// Leaves a mark and a new note waiting on every reference.
async function changeEverything(quest: SizedGrimoire): Promise<void> {
  const { questId, listId, owner } = quest;
  const { references } = await zoteroPassageOf(owner, quest);
  await Promise.all(
    references.flatMap(({ id: referenceId }) => [
      mark(owner, quest, referenceId, true),
      saveZoteroNote(owner.id, { questId, listId, referenceId }, "Mining"),
    ]),
  );
}

function formOf(fields: Readonly<Record<string, string>>): FormData {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) {
    form.set(name, value);
  }
  return form;
}

// Runs the action: how many statements it sent, and its answer, or
// REDIRECT when it ended in a redirect.
async function counted(act: () => Promise<unknown>): Promise<{
  readonly count: number;
  readonly answer: unknown;
}> {
  let answer: unknown;
  const statements = await statementsOf(async () => {
    try {
      answer = await act();
    } catch (error) {
      if (!isRedirectError(error)) {
        throw error;
      }
      answer = REDIRECT;
    }
  });
  return { count: statements.length, answer };
}

describe.each([
  ["small", SMALL],
  ["larger", LARGE],
])("the statements of a Zotero action in a %s list", (_name, size) => {
  test("a mark, a move and a Burial", async () => {
    const { questId, listId, first, last } = await sizedGrimoire(size);
    function change(
      edit: Parameters<typeof changeZoteroReferenceAction>[2],
    ): ReturnType<typeof counted> {
      return counted(() => changeZoteroReferenceAction(questId, listId, edit));
    }

    await expect(
      change({ kind: "mark", id: last.id, checked: true }),
    ).resolves.toMatchObject({ count: WRITE, answer: DONE });
    await expect(
      change({ kind: "move", id: last.id, before: first.id }),
    ).resolves.toMatchObject({ count: WRITE, answer: DONE });
    await expect(
      change({ kind: "move", id: last.id, before: undefined }),
    ).resolves.toMatchObject({ count: WRITE, answer: DONE });
    await expect(
      change({ kind: "bury", id: last.id, buried: true }),
    ).resolves.toMatchObject({ count: WRITE, answer: DONE });
  });

  test("a new note and an edited one", async () => {
    const { questId, listId, first } = await sizedGrimoire(size);
    const [note] = first.notes;
    function save(noteId?: string): ReturnType<typeof counted> {
      return counted(() =>
        saveZoteroNoteAction(
          { questId, listId, referenceId: first.id, noteId },
          "Written here",
        ),
      );
    }

    await expect(save()).resolves.toMatchObject({ count: WRITE, answer: DONE });
    await expect(save(note?.id)).resolves.toMatchObject({
      count: WRITE,
      answer: DONE,
    });
  });

  test("discarding, disconnecting and removing", async () => {
    const quest = await sizedGrimoire(size);
    const { questId, listId } = quest;
    await changeEverything(quest);

    await expect(
      counted(() => discardZoteroChangesAction(questId, listId)),
    ).resolves.toMatchObject({ count: WRITE, answer: DONE });
    expect((await zoteroPassageOf(quest.owner, quest)).pending).toBe(0);
    await expect(counted(disconnectZoteroAction)).resolves.toMatchObject({
      count: DISCONNECT,
      answer: DONE,
    });
    await expect(
      counted(() => removeZoteroPassageAction(questId, listId)),
    ).resolves.toStrictEqual({ count: WRITE, answer: REDIRECT });
  });

  test("settings, saved or not", async () => {
    const quest = await sizedGrimoire(size);
    const { questId, listId } = quest;
    function save(
      fields: Readonly<Record<string, string>>,
    ): ReturnType<typeof counted> {
      return counted(() =>
        saveZoteroPassageSettingsAction(
          {},
          formOf({ questId, listId, name: "Droughts", ...fields }),
        ),
      );
    }
    await changeEverything(quest);

    await expect(save({})).resolves.toMatchObject({
      count: WRITE,
      answer: { error: ZOTERO_COPY.settings.pending },
    });
    await expect(save({ checkable: "on", tag: READ })).resolves.toStrictEqual({
      count: WRITE,
      answer: { saved: PASSAGES_COPY.saved },
    });
    await expect(zoteroPassageOf(quest.owner, quest)).resolves.toMatchObject({
      checkmarkTag: READ,
    });
  });

  test("adding a list", async () => {
    const { questId, account, itemKeys } = await sizedGrimoire(size);
    const collectionKey = await addZoteroCollection(
      fakeZoteroOrigin(),
      account.zoteroUserId,
      "More reading",
    );
    await Promise.all(
      itemKeys.map((_key, index) =>
        addZoteroItem(fakeZoteroOrigin(), account.zoteroUserId, {
          bib: bookBib(`Editor ${index}`, "Droughts"),
          collections: [collectionKey],
        }),
      ),
    );

    await expect(
      counted(() =>
        createZoteroPassageAction({}, formOf({ questId, collectionKey })),
      ),
    ).resolves.toStrictEqual({ count: WRITE, answer: REDIRECT });
  });

  test("a sync, and one whose key Zotero refuses", async () => {
    const quest = await sizedGrimoire(size);
    const { questId, listId } = quest;
    await changeEverything(quest);

    await expect(
      counted(() => syncZoteroPassageAction(questId, listId)),
    ).resolves.toMatchObject({ count: SYNC, answer: DONE });
    await expect(zoteroPassageOf(quest.owner, quest)).resolves.toMatchObject({
      pending: 0,
      lastSync: { kind: "synced", sent: size, notesSent: size, waiting: 0 },
    });

    await revokeZoteroKey(fakeZoteroOrigin(), quest.apiKey);

    await expect(
      counted(() => syncZoteroPassageAction(questId, listId)),
    ).resolves.toMatchObject({
      count: REFUSED_SYNC,
      answer: { message: ZOTERO_COPY.problems["access-ended"] },
    });
  });
});

describe("the statements of connecting Zotero", () => {
  test("connecting, and Zotero's answer", async () => {
    const { questId, account, owner } = await sizedGrimoire(SMALL);

    await expect(
      counted(() =>
        connectZoteroAction({}, formOf({ questId, section: "zotero" })),
      ),
    ).resolves.toStrictEqual({ count: CONNECT, answer: REDIRECT });

    const started = await beginZoteroConnection(owner.id, {
      origin: "http://localhost:3494",
      returnTo: grimoirePath(questId),
      write: false,
    });
    requireTestCondition(started.kind === "authorize", started.kind);
    const back = await answerZoteroAuthorization(
      started.url,
      account.username,
      "accept",
    );
    const { count, answer } = await counted(() =>
      zoteroCallback(requestWithSession(back.toString())),
    );
    requireTestCondition(answer instanceof Response, "No page to return to");

    expect(count).toBe(WRITE);
    expect(answer.headers.get("location")).toContain("zotero=connected");
  });
});
