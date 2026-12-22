// Notes on the references of Zotero List passages, against the test
// database and the run's fake Zotero (test/support/zotero/fake-zotero.ts):
// reading Zotero's child notes, writing notes here, and sending them with
// Sync, with who in a quest may do what.
import { describe, expect, test } from "vitest";
import { saveUserName } from "@/server/db/features/accounts/users-writes.ts";
import { removeFromGrimoire } from "@/server/db/features/grimoires/membership-writes.ts";
import { discardZoteroChanges } from "@/server/db/features/zotero/zotero-passage-writes.ts";
import {
  addInvitee,
  addMember,
} from "../../support/grimoires/grimoire-members-test-kit.ts";
import { matching } from "../../support/matchers.mts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import {
  addZoteroNote,
  editZoteroItem,
} from "../../support/zotero/fake-zotero-kit.ts";
import {
  connectZotero,
  fakeZoteroOrigin,
  zoteroGrimoire,
  zoteroPassageOf,
} from "../../support/zotero/zotero-test-kit.ts";
import { doesWriteExpireRead } from "../test-database/read-cache-test-kit.ts";
import {
  named,
  notesOn,
  noteWrites,
  referenceBy,
  sync,
  TWO_BOOKS,
  writeNote,
} from "./zotero-sync-test-kit.ts";

describe("use_case_note_zotero_reference", () => {
  test("a sync reads Zotero's notes, and members' notes wait for the next", async () => {
    const [owner, member, invitee] = await Promise.all([
      testUser(),
      testUser(),
      testUser(),
    ]);
    await Promise.all([named(owner, "Autumn"), named(member, "Rowan")]);
    const quest = await zoteroGrimoire(owner, {
      items: TWO_BOOKS,
      write: true,
    });
    await addMember(owner, quest.questId, member);
    await addInvitee(owner, quest.questId, invitee);
    const origin = fakeZoteroOrigin();
    const { zoteroUserId } = quest.account;
    const [austen = "", zola = ""] = quest.itemKeys;
    await addZoteroNote(
      origin,
      zoteroUserId,
      austen,
      [
        '<div data-schema-version="9">',
        "<p>Free indirect speech &amp; irony.</p><p>Chapter 3.</p>",
        "</div>",
      ].join(""),
    );
    await addZoteroNote(
      origin,
      zoteroUserId,
      zola,
      "<h1>Mining</h1><p>The <b>strike</b> scenes.</p>",
    );

    await expect(sync(quest)).resolves.toBe("synced");
    await expect(notesOn(quest, "Austen")).resolves.toStrictEqual([
      {
        id: matching.any(String),
        text: "Free indirect speech & irony.\nChapter 3.",
        waiting: false,
        editable: true,
        author: "Autumn",
      },
    ]);

    // A note with formatting reads as its text, to edit in Zotero.
    const [formatted] = await notesOn(quest, "Zola");

    expect(formatted).toMatchObject({
      text: "Mining\nThe strike scenes.",
      editable: false,
    });
    await expect(
      writeNote(
        owner,
        quest,
        { author: "Zola", noteId: formatted?.id },
        "Plain now",
      ),
    ).resolves.toBe("formatted");

    // A member adds a note; an invitee can't.
    await expect(
      writeNote(member, quest, { author: "Zola" }, "  Compare Hugo.  "),
    ).resolves.toBe("saved");
    await expect(
      writeNote(invitee, quest, { author: "Zola" }, "Not mine"),
    ).resolves.toBe("missing");

    const waiting = await zoteroPassageOf(member, quest);

    expect(waiting.pending).toBe(1);
    expect(referenceBy(waiting, "Zola").notes[1]).toMatchObject({
      text: "Compare Hugo.",
      waiting: true,
      editable: true,
      author: "Rowan",
    });
    // Nothing reaches Zotero before the owner syncs.
    await expect(noteWrites(quest)).resolves.toStrictEqual([]);

    await expect(sync(quest)).resolves.toBe("synced");

    const writes = await noteWrites(quest);

    expect(writes).toStrictEqual([
      expect.objectContaining({
        parentItem: zola,
        note: "<p>Compare Hugo.</p>",
      }),
    ]);

    const after = await zoteroPassageOf(owner, quest);

    expect(after.pending).toBe(0);
    expect(after.lastSync).toMatchObject({
      kind: "synced",
      sent: 0,
      notesSent: 1,
      waiting: 0,
    });
    expect(
      referenceBy(after, "Zola").notes.map(({ text }) => text),
    ).toStrictEqual(["Mining\nThe strike scenes.", "Compare Hugo."]);
    // The sent note keeps its writer.
    expect(referenceBy(after, "Zola").notes[1]).toMatchObject({
      waiting: false,
      author: "Rowan",
    });

    // A second sync sends nothing again.
    await expect(sync(quest)).resolves.toBe("synced");
    await expect(noteWrites(quest)).resolves.toHaveLength(writes.length);
  });

  test("drops new notes and restores edited ones on Discard", async () => {
    const owner = await testUser();
    const quest = await zoteroGrimoire(owner, {
      items: TWO_BOOKS,
      write: true,
    });
    const [austen = ""] = quest.itemKeys;
    await addZoteroNote(
      fakeZoteroOrigin(),
      quest.account.zoteroUserId,
      austen,
      "<p>Kept</p>",
    );
    await sync(quest);
    const [note] = await notesOn(quest, "Austen");
    await writeNote(
      owner,
      quest,
      { author: "Austen", noteId: note?.id },
      "Lost",
    );
    await writeNote(owner, quest, { author: "Zola" }, "Never sent");

    expect((await zoteroPassageOf(owner, quest)).pending).toBe(2);

    await expect(
      discardZoteroChanges(owner.id, quest.questId, quest.listId),
    ).resolves.toBe("discarded");

    const after = await zoteroPassageOf(owner, quest);

    expect(after.pending).toBe(0);
    expect(referenceBy(after, "Austen").notes).toMatchObject([
      { text: "Kept", waiting: false },
    ]);
    expect(referenceBy(after, "Zola").notes).toStrictEqual([]);
  });

  test("sending notes needs write access, and a work that left drops its waiting note", async () => {
    const owner = await testUser();
    const quest = await zoteroGrimoire(owner, { items: TWO_BOOKS });
    const origin = fakeZoteroOrigin();
    const [austen = ""] = quest.itemKeys;
    await writeNote(owner, quest, { author: "Austen" }, "On Emma");
    await writeNote(owner, quest, { author: "Zola" }, "On Germinal");

    await expect(sync(quest)).resolves.toBe("no-write-access");

    const refused = await zoteroPassageOf(owner, quest);

    expect(refused.pending).toBe(2);
    expect(refused.lastSync).toMatchObject({
      kind: "failed",
      problem: "no-write-access",
      notesSent: 0,
    });
    await expect(noteWrites(quest)).resolves.toStrictEqual([]);

    await connectZotero(owner, quest.account, true);
    await editZoteroItem(origin, quest.account.zoteroUserId, austen, {
      collections: [],
    });

    await expect(sync(quest)).resolves.toBe("synced");
    await expect(noteWrites(quest)).resolves.toStrictEqual([
      expect.objectContaining({ note: "<p>On Germinal</p>" }),
    ]);

    const after = await zoteroPassageOf(owner, quest);

    expect(after.pending).toBe(0);
    expect(after.lastSync).toMatchObject({
      notesSent: 1,
      skipped: [{ key: austen }],
    });
  });
});

describe("author names on Zotero reference notes", () => {
  test("renaming a former member expires the name on their reference note", async () => {
    const [owner, member] = await Promise.all([testUser(), testUser()]);
    const quest = await zoteroGrimoire(owner, { items: TWO_BOOKS });
    await addMember(owner, quest.questId, member);

    await expect(
      writeNote(member, quest, { author: "Zola" }, "Compare Hugo."),
    ).resolves.toBe("saved");
    await expect(
      removeFromGrimoire(owner.id, {
        questId: quest.questId,
        person: member.id,
      }),
    ).resolves.toBe("removed");

    await expect(
      doesWriteExpireRead(
        () => notesOn(quest, "Zola"),
        () => saveUserName(member.id, "Rowan"),
      ),
    ).resolves.toBe(true);
    await expect(notesOn(quest, "Zola")).resolves.toMatchObject([
      { author: "Rowan" },
    ]);
  });
});
