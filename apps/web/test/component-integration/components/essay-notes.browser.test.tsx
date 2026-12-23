// An essay's notes: where the focus goes once a note is deleted.

import { describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { saveEssayNoteAction } from "@/actions/features/essays/essay-actions.ts";
import { EssayNotes } from "@/components/features/essays/essay-notes.tsx";
import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";
import { PASSAGE_ID } from "@/domain/features/passages/passage.ts";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";
import { holdAction } from "../../support/hold-action-test-kit.ts";
import { named } from "../../support/stable/named.ts";

const COPY: typeof ESSAY_COPY.notes = ESSAY_COPY.notes;
const ADDRESS = {
  questId: GRIMOIRE_ID.parse("22222222-2222-4222-8222-222222222501"),
  essayId: PASSAGE_ID.parse("22222222-2222-4222-8222-222222222502"),
};
const NOTES = ["First", "Second", "Third"].map((text) => ({
  id: text,
  text,
  createdAt: new Date("2026-11-18T12:00:00Z"),
}));

function notesView(texts: readonly string[]): React.JSX.Element {
  return (
    <EssayNotes
      address={ADDRESS}
      notes={NOTES.filter(({ text }) => texts.includes(text))}
    />
  );
}

function noteButton(
  text: string,
  name: string,
): ReturnType<typeof page.getByRole> {
  return page
    .getByRole("listitem")
    .filter({ hasText: text })
    .getByRole(...named("button", name));
}

describe("use_case_note_essay", () => {
  test.for([
    {
      of: ["First", "Second", "Third"],
      deleted: "Second",
      where: "the next note",
      target: noteButton("Third", COPY.edit),
    },
    {
      of: ["First", "Second"],
      deleted: "Second",
      where: "the note before it, after the last",
      target: noteButton("First", COPY.edit),
    },
    {
      of: ["First"],
      deleted: "First",
      where: "Add a note, after the only one",
      target: page.getByRole(...named("button", COPY.add)),
    },
  ])(
    "deleting a note by keyboard moves the focus to $where",
    async ({ of, deleted, target }) => {
      const save = holdAction(vi.mocked(saveEssayNoteAction));
      const view = await render(notesView(of));
      const button = noteButton(deleted, COPY.delete);
      button.element().focus();
      await userEvent.keyboard("{Enter}");
      await save.called;

      await expect.element(button).toBeDisabled();

      await view.rerender(notesView(of.filter((text) => text !== deleted)));
      save.answer({ kind: "saved" });

      await expect.element(target).toHaveFocus();
    },
  );

  test("a refused deletion says why and keeps the focus on its note", async () => {
    const save = holdAction(vi.mocked(saveEssayNoteAction));
    await render(notesView(["First", "Second"]));
    noteButton("Second", COPY.delete).element().focus();
    await userEvent.keyboard("{Enter}");
    await save.called;
    save.answer({ kind: "problem", text: COPY.unavailable });

    await expect.element(page.getByText(COPY.unavailable)).toBeVisible();

    const note = page.getByRole("listitem").filter({ hasText: "Second" });

    await expect
      .poll(() => note.element().contains(document.activeElement))
      .toBe(true);
  });
});
