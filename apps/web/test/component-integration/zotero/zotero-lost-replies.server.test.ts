// A waiting note that Zotero added while its answer never arrived, against
// the test database and the run's fake Zotero
// (test/support/zotero/fake-zotero.ts): the next sync finds that note
// rather than adding it twice, and loses no text written meanwhile.
import { describe, expect, test } from "vitest";
import type { ZoteroNoteId } from "@/domain/features/zotero/zotero.ts";
import { zoteroNoteKey } from "@/server/infrastructure/zotero/zotero-note-key.ts";
import { addMember } from "../../support/grimoires/grimoire-members-test-kit.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import {
  addZoteroItem,
  deleteZoteroItem,
  editZoteroItem,
  type FakeItemSeed,
  zoteroItemNow,
} from "../../support/zotero/fake-zotero-kit.ts";
import {
  fakeZoteroOrigin,
  type ZoteroGrimoire,
  zoteroGrimoire,
  zoteroPassageOf,
} from "../../support/zotero/zotero-test-kit.ts";
import {
  meetZoteroRequest,
  notesOn,
  noteWrites,
  sync,
  TWO_BOOKS,
  writeNote,
} from "./zotero-sync-test-kit.ts";

const NEW_ITEMS = /\/users\/[^/]+\/items$/u;

// Syncs while Zotero adds the first waiting note but its answer gets lost.
function syncLosingReply(quest: ZoteroGrimoire): ReturnType<typeof sync> {
  return meetZoteroRequest(
    ["POST", NEW_ITEMS],
    async (send) => {
      await send();
      throw new TypeError("fetch failed");
    },
    () => sync(quest),
  );
}

// A quest whose owner's note on Emma reached Zotero with its answer lost.
async function questWithLostReply(): Promise<{
  readonly quest: ZoteroGrimoire;
  readonly noteId: ZoteroNoteId;
  readonly noteKey: string;
}> {
  const quest = await zoteroGrimoire(await testUser(), {
    items: TWO_BOOKS,
    write: true,
  });
  await writeNote(quest.owner, quest, { author: "Austen" }, "Irony");
  const outcome = await syncLosingReply(quest);
  const [note] = await notesOn(quest, "Austen");
  const [created] = await noteWrites(quest);
  requireTestCondition(
    outcome === "zotero-unavailable" &&
      note?.waiting === true &&
      created !== undefined,
    "Zotero added the note, and its answer was lost",
  );
  return { quest, noteId: note.id, noteKey: created.noteKey };
}

function noteNow(
  quest: ZoteroGrimoire,
  noteKey: string,
): ReturnType<typeof zoteroItemNow> {
  return zoteroItemNow(fakeZoteroOrigin(), quest.account.zoteroUserId, noteKey);
}

describe("use_case_note_zotero_reference: a lost answer", () => {
  test("the next sync finds the note Zotero added instead of adding it again", async () => {
    const [owner, member] = await Promise.all([testUser(), testUser()]);
    const quest = await zoteroGrimoire(owner, {
      items: TWO_BOOKS,
      write: true,
    });
    await addMember(owner, quest.questId, member);
    await writeNote(member, quest, { author: "Austen" }, "Irony");
    const [waiting] = await notesOn(quest, "Austen");

    await expect(syncLosingReply(quest)).resolves.toBe("zotero-unavailable");
    await expect(notesOn(quest, "Austen")).resolves.toStrictEqual([waiting]);

    await expect(sync(quest)).resolves.toBe("synced");
    await expect(notesOn(quest, "Austen")).resolves.toStrictEqual([
      { ...waiting, waiting: false },
    ]);
    expect((await zoteroPassageOf(owner, quest)).lastSync).toMatchObject({
      kind: "synced",
      notesSent: 1,
      waiting: 0,
    });

    await expect(sync(quest)).resolves.toBe("synced");
    await expect(notesOn(quest, "Austen")).resolves.toHaveLength(1);
    await expect(noteWrites(quest)).resolves.toHaveLength(1);
  });

  test("text edited here between the tries replaces the text Zotero has", async () => {
    const { quest, noteId, noteKey } = await questWithLostReply();
    await writeNote(quest.owner, quest, { author: "Austen", noteId }, "Satire");

    await expect(sync(quest)).resolves.toBe("synced");
    await expect(notesOn(quest, "Austen")).resolves.toMatchObject([
      { id: noteId, text: "Satire", waiting: false },
    ]);
    await expect(noteWrites(quest)).resolves.toMatchObject([
      { noteKey, note: "<p>Irony</p>" },
      { noteKey, note: "<p>Satire</p>" },
    ]);
  });

  test("text edited in Zotero between the tries stays", async () => {
    const { quest, noteId, noteKey } = await questWithLostReply();
    await editZoteroItem(
      fakeZoteroOrigin(),
      quest.account.zoteroUserId,
      noteKey,
      { note: "<h1>Irony</h1><p>and wit</p>" },
    );

    await expect(sync(quest)).resolves.toBe("synced");
    await expect(notesOn(quest, "Austen")).resolves.toMatchObject([
      { id: noteId, text: "Irony\nand wit", waiting: false, editable: false },
    ]);
    await expect(noteWrites(quest)).resolves.toHaveLength(1);
  });

  test("text edited on both sides between the tries takes the text written here", async () => {
    const { quest, noteId, noteKey } = await questWithLostReply();
    await editZoteroItem(
      fakeZoteroOrigin(),
      quest.account.zoteroUserId,
      noteKey,
      { note: "<p>Wit</p>" },
    );
    await writeNote(quest.owner, quest, { author: "Austen", noteId }, "Satire");

    await expect(sync(quest)).resolves.toBe("synced");
    await expect(noteNow(quest, noteKey)).resolves.toMatchObject({
      note: "<p>Satire</p>",
    });
    await expect(notesOn(quest, "Austen")).resolves.toMatchObject([
      { id: noteId, text: "Satire", waiting: false },
    ]);
  });

  test.each([
    ["book", (): FakeItemSeed => ({ bib: "Theirs", collections: [] })],
    [
      "note on another work",
      ([, parentItem = ""]: readonly string[]): FakeItemSeed => ({
        bib: "",
        itemType: "note",
        parentItem,
        note: "<p>Theirs</p>",
        collections: [],
      }),
    ],
  ])("a %s that holds the note's key stays as it is", async (_kind, seedOf) => {
    const quest = await zoteroGrimoire(await testUser(), {
      items: TWO_BOOKS,
      write: true,
    });
    await writeNote(quest.owner, quest, { author: "Austen" }, "Irony");
    const [note] = await notesOn(quest, "Austen");
    requireTestCondition(note !== undefined, "The note waits");
    const key = await zoteroNoteKey(note.id);
    await addZoteroItem(fakeZoteroOrigin(), quest.account.zoteroUserId, {
      ...seedOf(quest.itemKeys),
      key,
    });
    const before = await noteNow(quest, key);

    await expect(sync(quest)).resolves.toBe("zotero-unavailable");
    await expect(noteNow(quest, key)).resolves.toStrictEqual(before);
    await expect(notesOn(quest, "Austen")).resolves.toMatchObject([
      { id: note.id, text: "Irony", waiting: true },
    ]);
    await expect(noteWrites(quest)).resolves.toStrictEqual([]);
  });

  test("a note trashed in Zotero before the next sync goes", async () => {
    const { quest, noteKey } = await questWithLostReply();
    await editZoteroItem(
      fakeZoteroOrigin(),
      quest.account.zoteroUserId,
      noteKey,
      { trashed: true },
    );

    await expect(sync(quest)).resolves.toBe("synced");
    await expect(notesOn(quest, "Austen")).resolves.toStrictEqual([]);
    await expect(noteWrites(quest)).resolves.toHaveLength(1);
  });

  test("a note deleted in Zotero before the next sync goes", async () => {
    const { quest, noteKey } = await questWithLostReply();
    await deleteZoteroItem(
      fakeZoteroOrigin(),
      quest.account.zoteroUserId,
      noteKey,
    );

    await expect(sync(quest)).resolves.toBe("synced");
    await expect(notesOn(quest, "Austen")).resolves.toStrictEqual([]);
    await expect(noteWrites(quest)).resolves.toHaveLength(1);
  });

  test("a note moved to another work in Zotero before the next sync shows there", async () => {
    const { quest, noteId, noteKey } = await questWithLostReply();
    const [, zola = ""] = quest.itemKeys;
    await editZoteroItem(
      fakeZoteroOrigin(),
      quest.account.zoteroUserId,
      noteKey,
      { parentItem: zola },
    );

    await expect(sync(quest)).resolves.toBe("synced");
    await expect(notesOn(quest, "Austen")).resolves.toStrictEqual([]);
    await expect(notesOn(quest, "Zola")).resolves.toMatchObject([
      { id: noteId, text: "Irony", waiting: false },
    ]);
    await expect(noteWrites(quest)).resolves.toHaveLength(1);
  });

  test("a note edited here after it was trashed in Zotero is added again", async () => {
    const { quest, noteId, noteKey } = await questWithLostReply();
    await editZoteroItem(
      fakeZoteroOrigin(),
      quest.account.zoteroUserId,
      noteKey,
      { trashed: true },
    );
    await writeNote(quest.owner, quest, { author: "Austen", noteId }, "Satire");

    await expect(sync(quest)).resolves.toBe("synced");
    await expect(notesOn(quest, "Austen")).resolves.toMatchObject([
      { id: noteId, text: "Satire", waiting: false },
    ]);

    const added = (await noteWrites(quest)).at(-1);

    expect(added?.note).toBe("<p>Satire</p>");
    expect(added?.noteKey).not.toBe(noteKey);
    await expect(noteNow(quest, noteKey)).resolves.toMatchObject({
      note: "<p>Irony</p>",
    });
  });
});

describe("use_case_note_zotero_reference: a note in Zotero's trash", () => {
  test("a synced note trashed in Zotero and edited here is added again", async () => {
    const quest = await zoteroGrimoire(await testUser(), {
      items: TWO_BOOKS,
      write: true,
    });
    await writeNote(quest.owner, quest, { author: "Austen" }, "Irony");
    await sync(quest);
    const [note] = await notesOn(quest, "Austen");
    const [{ noteKey } = { noteKey: "" }] = await noteWrites(quest);
    await editZoteroItem(
      fakeZoteroOrigin(),
      quest.account.zoteroUserId,
      noteKey,
      { trashed: true },
    );
    await writeNote(
      quest.owner,
      quest,
      { author: "Austen", noteId: note?.id },
      "Satire",
    );

    await expect(sync(quest)).resolves.toBe("synced");
    await expect(notesOn(quest, "Austen")).resolves.toMatchObject([
      { id: note?.id, text: "Satire", waiting: false },
    ]);

    await expect(sync(quest)).resolves.toBe("synced");
    await expect(notesOn(quest, "Austen")).resolves.toMatchObject([
      { id: note?.id, text: "Satire", waiting: false },
    ]);
    await expect(noteWrites(quest)).resolves.toHaveLength(2);
  });

  test("a note added again whose answer gets lost isn't added a third time", async () => {
    const quest = await zoteroGrimoire(await testUser(), {
      items: TWO_BOOKS,
      write: true,
    });
    await writeNote(quest.owner, quest, { author: "Austen" }, "Irony");
    await sync(quest);
    const [note] = await notesOn(quest, "Austen");
    const [{ noteKey } = { noteKey: "" }] = await noteWrites(quest);
    await deleteZoteroItem(
      fakeZoteroOrigin(),
      quest.account.zoteroUserId,
      noteKey,
    );
    await writeNote(
      quest.owner,
      quest,
      { author: "Austen", noteId: note?.id },
      "Satire",
    );

    await expect(syncLosingReply(quest)).resolves.toBe("zotero-unavailable");
    await expect(sync(quest)).resolves.toBe("synced");
    await expect(notesOn(quest, "Austen")).resolves.toMatchObject([
      { id: note?.id, text: "Satire", waiting: false },
    ]);

    const added = await noteWrites(quest);

    expect(new Set(added.map((write) => write.noteKey)).size).toBe(2);
  });
});
