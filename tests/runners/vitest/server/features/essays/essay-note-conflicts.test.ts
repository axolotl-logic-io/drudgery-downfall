import { describe, expect, test } from "vitest";
import { testEssay } from "#tests/runners/vitest/server/shared/essay-test-kit.ts";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { sharedGrimoire } from "#tests/shared/stored-members-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { readEssayNotes } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { saveEssayNoteAction } from "@/actions/features/essays/essay-actions.ts";
import { NOTE_MAX } from "@/constants/features/notes/notes.ts";

describe("essay note conflicts", () => {
  test("an edit of a note that changed since it was opened stops with the newer text, until the user has seen it", async () => {
    const { owner, member, grimoire } = await sharedGrimoire("History");
    const address = await testEssay(owner.id, grimoire.id, "Enclosure");
    await signIn(owner);
    await saveEssayNoteAction({ ...address, text: "Opened" });
    const [note] = await readEssayNotes(owner.id, address);
    function edit(
      opened: string,
      text: string,
    ): ReturnType<typeof saveEssayNoteAction> {
      return saveEssayNoteAction({ ...address, id: note?.id, opened, text });
    }
    function changedTo(latest: string): object {
      return { kind: "problem", text: t("essay.notes.changed"), latest };
    }

    await expect(edit("Opened", "Owner's")).resolves.toStrictEqual({
      kind: "saved",
    });

    await signIn(member);

    await expect(
      doesWriteExpireRead(
        () => readEssayNotes(member.id, address),
        async () => {
          await expect(edit("Opened", "Member's")).resolves.toStrictEqual(
            changedTo("Owner's"),
          );
        },
      ),
    ).resolves.toBe(false);

    await signIn(owner);
    await edit("Owner's", "Owner's second");
    await signIn(member);

    await expect(edit("Owner's", "Member's")).resolves.toStrictEqual(
      changedTo("Owner's second"),
    );
    await expect(readEssayNotes(owner.id, address)).resolves.toMatchObject([
      { text: "Owner's second" },
    ]);
    await expect(edit("Owner's second", "Member's")).resolves.toStrictEqual({
      kind: "saved",
    });
    await expect(readEssayNotes(owner.id, address)).resolves.toMatchObject([
      { text: "Member's" },
    ]);
  });

  test("an edit saves when the note has the new text already, and can't empty a note", async () => {
    const owner = await testUser();
    const { id: grimoireId } = await testData(owner).grimoire("Design");
    const address = await testEssay(owner.id, grimoireId, "Chairs");
    await signIn(owner);
    await saveEssayNoteAction({ ...address, text: "Measure the stool" });
    const [note] = await readEssayNotes(owner.id, address);

    await expect(
      saveEssayNoteAction({
        ...address,
        id: note?.id,
        opened: "Measure",
        text: "Measure the stool",
      }),
    ).resolves.toStrictEqual({ kind: "saved" });
    await expect(
      saveEssayNoteAction({
        ...address,
        id: note?.id,
        opened: note?.text,
        text: "",
      }),
    ).resolves.toStrictEqual({
      kind: "problem",
      text: t("essay.notes.problem", { max: NOTE_MAX }),
    });
    await expect(readEssayNotes(owner.id, address)).resolves.toStrictEqual([
      note,
    ]);
  });
});
