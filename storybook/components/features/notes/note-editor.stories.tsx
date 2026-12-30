import { expect, fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import type { PlayContext } from "#storybook/shared/play-open.ts";
import { t } from "#tests/shared/site-text.ts";
import { NoteEditor } from "@/web/features/notes/note-editor.tsx";

const NEWER_TEXT = "The archivist has the 1890 accession ledger.";
const TOO_LONG = "The note is too long.";

const meta = preview.meta({
  component: NoteEditor,
  args: {
    initial: "Ask the archivist about the 1890 accession ledger.",
    onSave: fn(async () => ({ kind: "saved" as const })),
    saved: t("essay.notes.saved"),
    onClose: fn(),
  },
});

export const Editing = meta.story({});

export const Empty = meta.story({
  args: { initial: "" },
});

export const SaveFails = meta.story({
  args: {
    onSave: fn(async () => ({
      kind: "problem" as const,
      text: TOO_LONG,
    })),
  },
  play: async ({ canvas, userEvent }: PlayContext): Promise<void> => {
    await userEvent.click(canvas.getByRole("button", { name: t("essay.notes.save") }));
    await expect(await canvas.findByRole("alert")).toHaveTextContent(TOO_LONG);
  },
});

export const Changed = meta.story({
  args: {
    onSave: fn(async () => ({
      kind: "problem" as const,
      text: t("essay.notes.changed"),
      latest: NEWER_TEXT,
    })),
  },
  play: async ({ canvas, userEvent }: PlayContext): Promise<void> => {
    await userEvent.click(canvas.getByRole("button", { name: t("essay.notes.save") }));
    await expect(await canvas.findByText(NEWER_TEXT)).toBeVisible();
  },
});
