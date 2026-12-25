import { describe, expect, test } from "vitest";
import { testEssay } from "#tests/runners/vitest/server/shared/essay-test-kit.ts";
import {
  doesWriteExpireRead,
  tagsExpiredBy,
  tagsKeptBy,
} from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { sharedGrimoire } from "#tests/shared/stored-members-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { readEssayNotes } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { saveEssayNoteAction } from "@/actions/features/essays/essay-actions.ts";
import { NOTE_MAX } from "@/constants/features/notes/notes.ts";
import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type {
  EssayNote,
  RemovedNote,
} from "@/domain/features/essays/essay-note.ts";
import { removeFromGrimoire } from "@/server/features/grimoires/membership-writes.ts";

// Removes a note as the signed-in user, and answers what Undo needs.
async function removeNote(
  address: EssayAddress,
  id: string | undefined,
): Promise<{ readonly undo: RemovedNote }> {
  const result = await saveEssayNoteAction({ ...address, id, text: "" });
  requireTestCondition(
    result.kind === "saved" && result.undo !== undefined,
    "Removing the note offered no Undo",
  );
  return { undo: result.undo };
}

// A shared essay with three notes, of which its signed-in owner has removed
// the second.
async function removedNote(): Promise<{
  readonly owner: User;
  readonly member: User;
  readonly address: EssayAddress;
  readonly removed: {
    readonly before: readonly EssayNote[];
    readonly undo: RemovedNote;
  };
}> {
  const { owner, member, grimoire } = await sharedGrimoire("History");
  const address = await testEssay(owner.id, grimoire.id, "Enclosure");
  await signIn(owner);
  await saveEssayNoteAction({ ...address, text: "First" });
  await saveEssayNoteAction({ ...address, text: "Second" });
  await saveEssayNoteAction({ ...address, text: "Third" });
  const before = await readEssayNotes(owner.id, address);
  const { undo } = await removeNote(address, before[1]?.id);
  return { owner, member, address, removed: { before, undo } };
}

describe("essay notes", () => {
  test("members add, edit and delete notes that everyone in the grimoire sees", async () => {
    const { owner, member, grimoire } = await sharedGrimoire("History");
    const address = await testEssay(owner.id, grimoire.id, "Enclosure");
    const kept = await tagsKeptBy(() => readEssayNotes(owner.id, address));

    await signIn(member);
    const expired = await tagsExpiredBy(async () => {
      await expect(
        saveEssayNoteAction({
          ...address,
          text: "  Find the Allen figures\r\n",
        }),
      ).resolves.toStrictEqual({ kind: "saved" });
    });

    expect([...kept].some((tag) => expired.has(tag))).toBe(true);
    await expect(
      saveEssayNoteAction({ ...address, text: "Ask about 1801" }),
    ).resolves.toStrictEqual({ kind: "saved" });

    const notes = await readEssayNotes(owner.id, address);

    expect(notes.map(({ text }) => text)).toStrictEqual([
      "Ask about 1801",
      "Find the Allen figures",
    ]);

    const [newest, oldest] = notes;
    await signIn(owner);

    await expect(
      saveEssayNoteAction({
        ...address,
        id: oldest?.id,
        opened: oldest?.text,
        text: "Allen, p. 40",
      }),
    ).resolves.toStrictEqual({ kind: "saved" });
    await expect(
      saveEssayNoteAction({ ...address, id: newest?.id, text: "" }),
    ).resolves.toMatchObject({ kind: "saved", undo: { id: newest?.id } });
    await expect(readEssayNotes(member.id, address)).resolves.toMatchObject([
      { id: oldest?.id, text: "Allen, p. 40" },
    ]);
    await expect(
      saveEssayNoteAction({
        ...address,
        id: newest?.id,
        opened: newest?.text,
        text: "Back again",
      }),
    ).resolves.toStrictEqual({
      kind: "problem",
      text: ESSAY_COPY.notes.unavailable,
    });

    // The owner's page may still show the note, so its reads expire.
    await expect(
      doesWriteExpireRead(
        () => readEssayNotes(owner.id, address),
        async () => {
          await expect(
            saveEssayNoteAction({ ...address, id: newest?.id, text: "" }),
          ).resolves.toStrictEqual({
            kind: "problem",
            text: ESSAY_COPY.notes.unavailable,
          });
        },
      ),
    ).resolves.toBe(true);
  });

  test("outsiders can't read or change an essay's notes, and empty or long notes are refused", async () => {
    const [owner, outsider] = await Promise.all([testUser(), testUser()]);
    const { id: grimoireId } = await testData(owner).grimoire("Design");
    const address = await testEssay(owner.id, grimoireId, "Chairs");
    await signIn(owner);
    await saveEssayNoteAction({ ...address, text: "Measure the stool" });
    const [note] = await readEssayNotes(owner.id, address);

    await expect(
      saveEssayNoteAction({ ...address, text: " \n " }),
    ).resolves.toStrictEqual({
      kind: "problem",
      text: ESSAY_COPY.notes.problem,
    });
    await expect(
      saveEssayNoteAction({ ...address, text: "x".repeat(NOTE_MAX + 1) }),
    ).resolves.toStrictEqual({
      kind: "problem",
      text: ESSAY_COPY.notes.problem,
    });

    await signIn(outsider);

    await expect(readEssayNotes(outsider.id, address)).resolves.toStrictEqual(
      [],
    );
    await expect(
      saveEssayNoteAction({ ...address, text: "Mine now" }),
    ).resolves.toStrictEqual({
      kind: "problem",
      text: ESSAY_COPY.essayUnavailable,
    });
    await expect(
      saveEssayNoteAction({
        ...address,
        id: note?.id,
        opened: note?.text,
        text: "Changed",
      }),
    ).resolves.toStrictEqual({
      kind: "problem",
      text: ESSAY_COPY.notes.unavailable,
    });

    await expect(
      saveEssayNoteAction({ ...address, id: note?.id, text: "" }),
    ).resolves.toStrictEqual({
      kind: "problem",
      text: ESSAY_COPY.notes.unavailable,
    });
    await expect(readEssayNotes(owner.id, address)).resolves.toMatchObject([
      { text: "Measure the stool" },
    ]);
  });

  test("undo puts a removed note back in its place, once, with its date", async () => {
    const { owner, address, removed } = await removedNote();

    await expect(readEssayNotes(owner.id, address)).resolves.toMatchObject([
      { text: "Third" },
      { text: "First" },
    ]);

    await expect(
      doesWriteExpireRead(
        () => readEssayNotes(owner.id, address),
        async () => {
          await expect(
            saveEssayNoteAction({ ...address, undo: removed.undo }),
          ).resolves.toStrictEqual({ kind: "saved" });
        },
      ),
    ).resolves.toBe(true);
    await expect(readEssayNotes(owner.id, address)).resolves.toStrictEqual(
      removed.before,
    );

    // A second Undo leaves a note that was edited since as it is.
    await saveEssayNoteAction({
      ...address,
      id: removed.undo.id,
      opened: "Second",
      text: "Second, checked",
    });

    await expect(
      saveEssayNoteAction({ ...address, undo: removed.undo }),
    ).resolves.toStrictEqual({ kind: "saved" });
    await expect(readEssayNotes(owner.id, address)).resolves.toMatchObject([
      { text: "Third" },
      { id: removed.undo.id, text: "Second, checked" },
      { text: "First" },
    ]);
  });

  test("undo refuses a note that the server did not remove, or not for this user and essay", async () => {
    const { owner, member, address, removed } = await removedNote();
    const { undo } = removed;
    const other = await testEssay(owner.id, address.grimoireId, "Commons");
    const kept = await readEssayNotes(owner.id, address);
    const refused = {
      kind: "problem",
      text: ESSAY_COPY.notes.restoreFailed,
    };

    await expect(
      saveEssayNoteAction({ ...other, undo }),
    ).resolves.toStrictEqual(refused);

    const forged = await Promise.all(
      [
        { id: crypto.randomUUID() },
        { id: kept[0]?.id },
        { text: "Forged" },
        { createdAt: "2001-01-01 00:00:00+00" },
        { signature: "" },
      ].map((change) =>
        saveEssayNoteAction({ ...address, undo: { ...undo, ...change } }),
      ),
    );

    expect(forged).toStrictEqual(forged.map(() => refused));

    await signIn(member);

    await expect(
      saveEssayNoteAction({ ...address, undo }),
    ).resolves.toStrictEqual(refused);
    await expect(readEssayNotes(owner.id, address)).resolves.toStrictEqual(
      kept,
    );
    await expect(readEssayNotes(owner.id, other)).resolves.toStrictEqual([]);
  });

  test("undo refuses a user who has lost the essay since", async () => {
    const { owner, member, address } = await removedNote();
    const [note] = await readEssayNotes(member.id, address);
    await signIn(member);
    const { undo } = await removeNote(address, note?.id);
    await removeFromGrimoire(owner.id, {
      grimoireId: address.grimoireId,
      person: member.id,
    });

    await expect(
      saveEssayNoteAction({ ...address, undo }),
    ).resolves.toStrictEqual({
      kind: "problem",
      text: ESSAY_COPY.notes.restoreFailed,
    });
    await expect(readEssayNotes(owner.id, address)).resolves.toMatchObject([
      { text: "First" },
    ]);
  });
});
