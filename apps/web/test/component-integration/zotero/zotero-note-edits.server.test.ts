// Notes on Zotero references that Zotero has already, against the test
// database and the run's fake Zotero (test/support/zotero/fake-zotero.ts):
// edited or deleted here, there, or on both sides before a sync.
import { describe, expect, test } from "vitest";
import { addMember } from "../../support/grimoires/grimoire-members-test-kit.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import {
  addZoteroNote,
  deleteZoteroItem,
  editZoteroItem,
  holdZoteroItems,
  interfereWithZoteroItem,
  releaseZoteroItems,
  zoteroItemNow,
  zoteroItemsHeld,
} from "../../support/zotero/fake-zotero-kit.ts";
import {
  fakeZoteroOrigin,
  zoteroGrimoire,
  zoteroPassageOf,
} from "../../support/zotero/zotero-test-kit.ts";
import {
  meetZoteroRequest,
  named,
  notesOn,
  noteWrites,
  sync,
  TWO_BOOKS,
  writeNote,
} from "./zotero-sync-test-kit.ts";

const ITEM = /\/items\/[A-Z0-9]{8}$/u;

describe("use_case_note_zotero_reference: edits", () => {
  test("an edit is sent over Zotero's, even when Zotero changed it first", async () => {
    const owner = await testUser();
    const quest = await zoteroGrimoire(owner, {
      items: TWO_BOOKS,
      write: true,
    });
    const origin = fakeZoteroOrigin();
    const { zoteroUserId } = quest.account;
    const [austen = ""] = quest.itemKeys;
    const noteKey = await addZoteroNote(
      origin,
      zoteroUserId,
      austen,
      "<p>First thoughts</p>",
    );
    await sync(quest);
    const [note] = await notesOn(quest, "Austen");

    await expect(
      writeNote(
        owner,
        quest,
        { author: "Austen", noteId: note?.id },
        "Second thoughts\n\n\nwith a gap",
      ),
    ).resolves.toBe("saved");

    await interfereWithZoteroItem(origin, zoteroUserId, noteKey, {
      note: "<p>Edited in Zotero</p>",
    });

    await expect(sync(quest)).resolves.toBe("synced");

    const now = await zoteroItemNow(origin, zoteroUserId, noteKey);

    expect(now).toMatchObject({
      note: "<p>Second thoughts</p><p></p><p>with a gap</p>",
    });
    await expect(notesOn(quest, "Austen")).resolves.toMatchObject([
      { id: note?.id, text: "Second thoughts\n\nwith a gap", waiting: false },
    ]);

    // Writing a note back to what Zotero has leaves nothing to send.
    await writeNote(
      owner,
      quest,
      { author: "Austen", noteId: note?.id },
      "Changed my mind",
    );

    expect((await zoteroPassageOf(owner, quest)).pending).toBe(1);

    await writeNote(
      owner,
      quest,
      { author: "Austen", noteId: note?.id },
      "Second thoughts\n\nwith a gap",
    );

    expect((await zoteroPassageOf(owner, quest)).pending).toBe(0);
  });

  test("changing a note back during Sync waits for the next Sync", async () => {
    const owner = await testUser();
    const quest = await zoteroGrimoire(owner, {
      items: TWO_BOOKS,
      write: true,
    });
    const origin = fakeZoteroOrigin();
    const { zoteroUserId } = quest.account;
    await writeNote(owner, quest, { author: "Austen" }, "Original");

    await expect(sync(quest)).resolves.toBe("synced");

    const [original] = await notesOn(quest, "Austen");
    requireTestCondition(
      original !== undefined,
      "The original note was synced",
    );
    const address = { author: "Austen", noteId: original.id };
    await writeNote(owner, quest, address, "First edit");

    await holdZoteroItems(origin, zoteroUserId);
    const running = sync(quest);
    await zoteroItemsHeld(origin, zoteroUserId);
    try {
      await expect(writeNote(owner, quest, address, "Original")).resolves.toBe(
        "saved",
      );
    } finally {
      await releaseZoteroItems(origin, zoteroUserId);
    }

    await expect(running).resolves.toBe("synced");
    await expect(notesOn(quest, "Austen")).resolves.toMatchObject([
      { id: original.id, text: "Original", waiting: true },
    ]);

    await expect(sync(quest)).resolves.toBe("synced");
    await expect(notesOn(quest, "Austen")).resolves.toMatchObject([
      { id: original.id, text: "Original", waiting: false },
    ]);

    const writes = await noteWrites(quest);

    expect(writes.map(({ note }) => note)).toStrictEqual([
      "<p>Original</p>",
      "<p>First edit</p>",
      "<p>Original</p>",
    ]);
    expect(new Set(writes.map(({ noteKey }) => noteKey)).size).toBe(1);
  });

  test("a note edited in Zotero shows Zotero's text, and a waiting note deleted there is added again", async () => {
    const [owner, member] = await Promise.all([testUser(), testUser()]);
    await Promise.all([named(owner, "Autumn"), named(member, "Rowan")]);
    const quest = await zoteroGrimoire(owner, {
      items: TWO_BOOKS,
      write: true,
    });
    await addMember(owner, quest.questId, member);
    const origin = fakeZoteroOrigin();
    const { zoteroUserId } = quest.account;
    await writeNote(member, quest, { author: "Austen" }, "Rowan's note");
    await writeNote(member, quest, { author: "Zola" }, "Another");
    await sync(quest);
    const initialWrites = await noteWrites(quest);
    const austen = initialWrites.find(
      ({ note }) => note === "<p>Rowan's note</p>",
    );
    const zola = initialWrites.find(({ note }) => note === "<p>Another</p>");
    requireTestCondition(
      austen !== undefined && zola !== undefined,
      "Both original notes were sent to Zotero",
    );

    // Someone edits the Austen note in Zotero; its writer is the owner now.
    await editZoteroItem(origin, zoteroUserId, austen.noteKey, {
      note: "<p>Autumn's words</p>",
    });
    // The Zola note is edited here, then deleted in Zotero before the sync.
    const [zolaNote] = await notesOn(quest, "Zola");
    await writeNote(
      member,
      quest,
      { author: "Zola", noteId: zolaNote?.id },
      "Another, longer",
    );
    await deleteZoteroItem(origin, zoteroUserId, zola.noteKey);

    await expect(sync(quest)).resolves.toBe("synced");
    await expect(notesOn(quest, "Austen")).resolves.toMatchObject([
      { text: "Autumn's words", author: "Autumn", waiting: false },
    ]);

    const replacement = (await noteWrites(quest)).at(-1);
    requireTestCondition(replacement !== undefined, "The edit was sent");

    expect(replacement).toMatchObject({
      parentItem: zola.parentItem,
      note: "<p>Another, longer</p>",
    });
    expect(replacement.noteKey).not.toBe(zola.noteKey);
    await expect(notesOn(quest, "Zola")).resolves.toMatchObject([
      { text: "Another, longer", waiting: false, author: "Rowan" },
    ]);

    // A note deleted in Zotero that waits for nothing goes.
    await deleteZoteroItem(origin, zoteroUserId, replacement.noteKey);

    await expect(sync(quest)).resolves.toBe("synced");
    await expect(notesOn(quest, "Zola")).resolves.toStrictEqual([]);
  });

  test("replacing a note deleted after the read keeps its local identity", async () => {
    const owner = await testUser();
    const quest = await zoteroGrimoire(owner, {
      items: TWO_BOOKS,
      write: true,
    });
    const origin = fakeZoteroOrigin();
    const { zoteroUserId } = quest.account;
    await writeNote(owner, quest, { author: "Austen" }, "Original");

    await expect(sync(quest)).resolves.toBe("synced");

    const [original] = await notesOn(quest, "Austen");
    const [created] = await noteWrites(quest);
    requireTestCondition(
      original !== undefined && created !== undefined,
      "The original note was synced",
    );

    await writeNote(
      owner,
      quest,
      { author: "Austen", noteId: original.id },
      "Edited",
    );

    await expect(
      meetZoteroRequest(
        ["PATCH", ITEM],
        async (send) => {
          await deleteZoteroItem(origin, zoteroUserId, created.noteKey);
          return send();
        },
        () => sync(quest),
      ),
    ).resolves.toBe("synced");
    await expect(notesOn(quest, "Austen")).resolves.toMatchObject([
      { id: original.id, text: "Edited", waiting: false },
    ]);
    expect((await noteWrites(quest)).at(-1)?.noteKey).not.toBe(created.noteKey);
    await expect(sync(quest)).resolves.toBe("synced");
    await expect(noteWrites(quest)).resolves.toHaveLength(2);
  });
});
