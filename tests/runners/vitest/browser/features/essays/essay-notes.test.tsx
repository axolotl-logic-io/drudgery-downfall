// An essay's notes: where the focus goes once a note is removed, what each
// change says, and Undo.

import { describe, expect, test, vi } from "vitest";
import { type Locator, page, userEvent } from "vitest/browser";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import { named } from "#tests/shared/stable/named.ts";
import { saveEssayNoteAction } from "@/actions/features/essays/essay-actions.ts";
import { EssayNotes } from "@/components/features/essays/essay-notes.tsx";
import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";
import type { RemovedNote } from "@/domain/features/essays/essay-note.ts";
import { PASSAGE_ID } from "@/domain/features/passages/passage.ts";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";

const COPY = ESSAY_COPY.notes;
const ADDRESS = {
  grimoireId: GRIMOIRE_ID.parse("22222222-2222-4222-8222-222222222501"),
  essayId: PASSAGE_ID.parse("22222222-2222-4222-8222-222222222502"),
};
const NOTES = ["First", "Second", "Third"].map((text) => ({
  id: text,
  text,
  createdAt: new Date("2026-11-18T12:00:00Z"),
}));

const UNDO: RemovedNote = {
  id: crypto.randomUUID(),
  text: "Second",
  createdAt: "2026-11-18 12:00:00+00",
  signature: "signed",
};

function notesView(texts: readonly string[]): React.JSX.Element {
  return (
    <EssayNotes
      address={ADDRESS}
      notes={NOTES.filter(({ text }) => texts.includes(text))}
    />
  );
}

function noteButton(text: string, name: (excerpt: string) => string): Locator {
  return page
    .getByRole("listitem")
    .filter({ hasText: text })
    .getByRole(...named("button", name(text)));
}

describe("an essay's notes", () => {
  test.for([
    {
      of: ["First", "Second", "Third"],
      removed: "Second",
      where: "the next note",
      target: noteButton("Third", COPY.editNote),
    },
    {
      of: ["First", "Second"],
      removed: "Second",
      where: "the note before it, after the last",
      target: noteButton("First", COPY.editNote),
    },
    {
      of: ["First"],
      removed: "First",
      where: "Add a note, after the only one",
      target: page.getByRole(...named("button", COPY.add)),
    },
  ])(
    "removing a note by keyboard moves the focus to $where",
    async ({ of, removed, target }) => {
      const save = holdAction(vi.mocked(saveEssayNoteAction));
      const view = await renderInSite(notesView(of));
      const button = noteButton(removed, COPY.removeNote);
      button.element().focus();
      await userEvent.keyboard("{Enter}");
      await save.called;

      await expect.element(button).toBeDisabled();

      await view.rerender(notesView(of.filter((text) => text !== removed)));
      save.answer({ kind: "saved" });

      await expect.element(target).toHaveFocus();
    },
  );

  test("a refused removal says why and keeps the focus on its note", async () => {
    const save = holdAction(vi.mocked(saveEssayNoteAction));
    await renderInSite(notesView(["First", "Second"]));
    noteButton("Second", COPY.removeNote).element().focus();
    await userEvent.keyboard("{Enter}");
    await save.called;
    save.answer({ kind: "problem", text: COPY.unavailable });

    await expect.element(page.getByText(COPY.unavailable)).toBeVisible();

    const note = page.getByRole("listitem").filter({ hasText: "Second" });

    await expect
      .poll(() => note.element().contains(document.activeElement))
      .toBe(true);
  });

  test("a removed note can be put back with Undo", async () => {
    const save = holdAction(vi.mocked(saveEssayNoteAction));
    const view = await renderInSite(notesView(["First", "Second"]));
    await noteButton("Second", COPY.removeNote).click();

    await expect(save.called).resolves.toStrictEqual([
      { ...ADDRESS, id: "Second", text: "" },
    ]);

    await view.rerender(notesView(["First"]));
    save.answer({ kind: "saved", undo: UNDO });

    await expect.element(page.getByText(COPY.removed)).toBeVisible();

    const undo = page.getByRole(...named("button", ESSAY_COPY.undo));
    const lost = holdAction(vi.mocked(saveEssayNoteAction));
    await undo.click();

    await expect(lost.called).resolves.toStrictEqual([
      { ...ADDRESS, undo: UNDO },
    ]);

    await view.rerender(notesView(["First", "Second"]));
    lost.answer({ kind: "saved" });

    await expect.element(page.getByText(COPY.restored)).toBeVisible();
    await expect.element(undo).not.toBeInTheDocument();
  });

  test("an Undo that gets no answer says so", async () => {
    vi.mocked(saveEssayNoteAction)
      .mockResolvedValueOnce({ kind: "saved", undo: UNDO })
      .mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await renderInSite(notesView(["First"]));
    await noteButton("First", COPY.removeNote).click();
    await page.getByRole(...named("button", ESSAY_COPY.undo)).click();

    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent(COPY.restoreFailed);
  });

  test("adding and editing a note save it and say so", async () => {
    vi.mocked(saveEssayNoteAction).mockResolvedValue({ kind: "saved" });
    await renderInSite(notesView(["First"]));
    const field = page.getByRole(...named("textbox", COPY.field));
    const save = page.getByRole(...named("button", COPY.save));
    await page.getByRole(...named("button", COPY.add)).click();
    await field.fill("Second");
    await save.click();

    await expect.element(page.getByText(COPY.added)).toBeVisible();
    expect(saveEssayNoteAction).toHaveBeenLastCalledWith({
      ...ADDRESS,
      id: undefined,
      text: "Second",
    });

    await noteButton("First", COPY.editNote).click();

    await expect.element(field).toHaveValue("First");

    await field.fill("First, checked");
    await save.click();

    await expect.element(page.getByText(COPY.saved)).toBeVisible();
    expect(saveEssayNoteAction).toHaveBeenLastCalledWith({
      ...ADDRESS,
      id: "First",
      opened: "First",
      text: "First, checked",
    });
    await expect.element(noteButton("First", COPY.editNote)).toHaveFocus();
  });

  test("canceling an edit closes the editor and returns the focus to the note's Edit", async () => {
    await renderInSite(notesView(["First", "Second"]));
    await noteButton("Second", COPY.editNote).click();
    await page.getByRole(...named("button", COPY.cancel)).click();

    await expect
      .element(page.getByRole(...named("textbox", COPY.field)))
      .not.toBeInTheDocument();
    await expect.element(noteButton("Second", COPY.editNote)).toHaveFocus();
  });

  test("a refused edit keeps the focus on Save", async () => {
    const refused = holdAction(vi.mocked(saveEssayNoteAction));
    await renderInSite(notesView(["First"]));
    await noteButton("First", COPY.editNote).click();
    await page.getByRole(...named("textbox", COPY.field)).fill("Mine");
    const save = page.getByRole(...named("button", COPY.save));
    await save.click();
    await refused.called;
    refused.answer({ kind: "problem", text: COPY.unavailable });

    await expect.element(save).toBeEnabled();
    await expect.element(save).toHaveFocus();
  });

  test("a note's text can be reached, but not changed, while the note saves", async () => {
    const refused = holdAction(vi.mocked(saveEssayNoteAction));
    await renderInSite(notesView(["First"]));
    await noteButton("First", COPY.editNote).click();
    const field = page.getByRole(...named("textbox", COPY.field));
    await field.fill("Mine");
    await page.getByRole(...named("button", COPY.save)).click();
    await refused.called;
    await field.click();
    await userEvent.keyboard("!");
    refused.answer({ kind: "problem", text: COPY.unavailable });

    await expect.element(page.getByText(COPY.unavailable)).toBeVisible();
    await expect.element(field).toHaveFocus();
    await expect.element(field).toHaveValue("Mine");
  });

  test("a note that someone else changed keeps the user's text, shows the newer text and saves anyway", async () => {
    await renderInSite(notesView(["First"]));
    await noteButton("First", COPY.editNote).click();
    const field = page.getByRole(...named("textbox", COPY.field));
    await field.fill("Mine");
    const request = { ...ADDRESS, id: "First", text: "Mine" };
    const saveAnyway = page.getByRole(
      ...named("button", ESSAY_COPY.saveAnyway),
    );

    const first = holdAction(vi.mocked(saveEssayNoteAction));
    await page.getByRole(...named("button", COPY.save)).click();

    await expect(first.called).resolves.toStrictEqual([
      { ...request, opened: "First" },
    ]);

    first.answer({ kind: "problem", text: COPY.changed, latest: "Theirs" });

    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent(COPY.changed);
    await expect
      .element(page.getByText("Theirs", { exact: true }))
      .toBeVisible();
    await expect.element(field).toHaveValue("Mine");
    await expect.element(field).toHaveFocus();
    await expect
      .element(field)
      .toHaveAccessibleDescription(`${COPY.hint} ${COPY.changed}`);

    const second = holdAction(vi.mocked(saveEssayNoteAction));
    await saveAnyway.click();

    await expect(second.called).resolves.toStrictEqual([
      { ...request, opened: "Theirs" },
    ]);

    second.answer({
      kind: "problem",
      text: COPY.changed,
      latest: "Theirs again",
    });

    await expect.element(page.getByText("Theirs again")).toBeVisible();

    const third = holdAction(vi.mocked(saveEssayNoteAction));
    await saveAnyway.click();

    await expect(third.called).resolves.toStrictEqual([
      { ...request, opened: "Theirs again" },
    ]);

    third.answer({ kind: "saved" });

    await expect.element(page.getByText(COPY.saved)).toBeVisible();
    await expect.element(field).not.toBeInTheDocument();
  });
});
