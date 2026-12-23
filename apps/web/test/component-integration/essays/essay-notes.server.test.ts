import { describe, expect, test } from "vitest";
import { saveEssayNoteAction } from "@/actions/features/essays/essay-actions.ts";
import { NOTE_MAX } from "@/constants/features/notes/notes.ts";
import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";
import { sharedQuest } from "../../support/grimoires/grimoire-members-test-kit.ts";
import { testData } from "../../support/test-database/data-test-kit.ts";
import { readEssayNotes } from "../../support/test-database/page-reads-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import {
  doesWriteExpireRead,
  tagsExpiredBy,
  tagsKeptBy,
} from "../test-database/read-cache-test-kit.ts";
import { signIn } from "../test-database/session-test-kit.ts";
import { testEssay } from "./essay-test-kit.ts";

describe("essay notes", () => {
  test("members add, edit and delete notes that everyone in the grimoire sees", async () => {
    expect.hasAssertions();

    const { owner, member, quest } = await sharedQuest("History");
    const address = await testEssay(owner.id, quest.id, "Enclosure");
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
      saveEssayNoteAction({ ...address, id: oldest?.id, text: "Allen, p. 40" }),
    ).resolves.toStrictEqual({ kind: "saved" });
    await expect(
      saveEssayNoteAction({ ...address, id: newest?.id, text: "" }),
    ).resolves.toStrictEqual({ kind: "saved" });
    await expect(readEssayNotes(member.id, address)).resolves.toMatchObject([
      { id: oldest?.id, text: "Allen, p. 40" },
    ]);
    await expect(
      saveEssayNoteAction({ ...address, id: newest?.id, text: "Back again" }),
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
    expect.hasAssertions();

    const [owner, outsider] = await Promise.all([testUser(), testUser()]);
    const { id: questId } = await testData(owner).quest("Design");
    const address = await testEssay(owner.id, questId, "Chairs");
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
      text: ESSAY_COPY.notes.unavailable,
    });
    await expect(
      saveEssayNoteAction({ ...address, id: note?.id, text: "Changed" }),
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
});
