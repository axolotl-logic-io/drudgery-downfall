import { describe, expect, test } from "vitest";
import {
  addSection,
  sharedEssay,
} from "#tests/runners/vitest/server/shared/essay-test-kit.ts";
import { expectRedirect } from "#tests/runners/vitest/server/shared/navigation-test-kit.ts";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { sampleGrimoireId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import {
  readEssayNotes,
  readEssayOutline,
} from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import {
  changeOutlineAction,
  removeEssayAction,
  saveEssayNoteAction,
  saveParagraphAction,
} from "@/actions/features/essays/essay-actions.ts";
import { PASSAGE_WORD_MAX } from "@/constants/features/passages/passages.ts";
import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";

describe("a write by a user who is signed out", () => {
  test("says so without leaving the page, and saves nothing", async () => {
    const { owner, address, first } = await sharedEssay("The river rose.");
    const refused = { kind: "problem", text: ESSAY_COPY.signedOut };

    await expect(
      saveParagraphAction({
        ...address,
        change: { place: { kind: "end" }, text: "Lost?" },
      }),
    ).resolves.toStrictEqual(refused);
    await expect(
      changeOutlineAction({
        ...address,
        change: { kind: "remove", id: first.id },
      }),
    ).resolves.toStrictEqual(refused);
    await expect(
      saveEssayNoteAction({ ...address, text: "Lost?" }),
    ).resolves.toStrictEqual({ kind: "problem", text: ESSAY_COPY.signedOut });

    const { nodes } = await readEssayOutline(owner.id, address);

    expect(nodes.map(({ id }) => id)).toStrictEqual([first.id]);
    await expect(readEssayNotes(owner.id, address)).resolves.toStrictEqual([]);
  });
});

describe("a request that can't be read", () => {
  test("answers each action's problem", async () => {
    await signIn(await testUser());

    await expect(saveParagraphAction({})).resolves.toStrictEqual({
      kind: "problem",
      text: ESSAY_COPY.paragraphFailed,
    });
    await expect(changeOutlineAction(undefined)).resolves.toStrictEqual({
      kind: "problem",
      text: ESSAY_COPY.failed,
    });
    await expect(saveEssayNoteAction(null)).resolves.toStrictEqual({
      kind: "problem",
      text: ESSAY_COPY.notes.problem,
    });
    await expect(removeEssayAction("essay")).resolves.toStrictEqual({
      kind: "problem",
      text: ESSAY_COPY.essayUnavailable,
    });
  });

  test.for([
    ["missing", " ", "A section needs a name."],
    ["multiLine", "Floods\nand droughts", "Keep the section name on one line."],
    [
      "tooLong",
      "x".repeat(PASSAGE_WORD_MAX + 1),
      "Use a shorter name, of at most 80 characters.",
    ],
  ] as const)(
    "a section name that is %s says what to change",
    async ([, name, text]) => {
      const { owner, address } = await sharedEssay("The river rose.");
      const id = await addSection(owner.id, address, "Floods");
      await signIn(owner);
      const refused = { kind: "problem", text };

      await expect(
        changeOutlineAction({
          ...address,
          change: {
            place: { kind: "end" },
            kind: "add",
            node: { kind: "section", name },
          },
        }),
      ).resolves.toStrictEqual(refused);
      await expect(
        changeOutlineAction({
          ...address,
          change: { kind: "rename", id, name },
        }),
      ).resolves.toStrictEqual(refused);
    },
  );
});

describe("an essay's removal", () => {
  test("opens the grimoire, and says when the essay is gone already", async () => {
    const { owner, address } = await sharedEssay("The river rose.");
    await signIn(await testUser());
    const missing = { kind: "problem", text: ESSAY_COPY.essayUnavailable };

    await expect(removeEssayAction(address)).resolves.toStrictEqual(missing);

    await signIn(owner);

    await expect(
      removeEssayAction({ ...address, grimoireId: sampleGrimoireId() }),
    ).resolves.toStrictEqual(missing);

    await expectRedirect(
      () => removeEssayAction(address),
      grimoirePath(address.grimoireId),
    );

    // The owner's page may still show the essay, so its reads expire.
    await expect(
      doesWriteExpireRead(
        () => readEssayOutline(owner.id, address),
        async () => {
          await expect(removeEssayAction(address)).resolves.toStrictEqual(
            missing,
          );
        },
      ),
    ).resolves.toBe(true);
  });
});
