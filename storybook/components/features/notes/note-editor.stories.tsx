import type { StoryContext } from "@storybook/nextjs-vite";
import { expect, fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import { NoteEditor } from "@/components/features/notes/note-editor.tsx";
import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";

const NEWER_TEXT = "The archivist has the 1890 accession ledger.";
const TOO_LONG = "The note is too long.";

const meta = preview.meta({
  component: NoteEditor,
  args: {
    initial: "Ask the archivist about the 1890 accession ledger.",
    onSave: fn(async () => ({ kind: "saved" as const })),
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
  play: async ({
    canvas,
    userEvent,
  }: Pick<StoryContext, "canvas" | "userEvent">): Promise<void> => {
    await userEvent.click(
      canvas.getByRole("button", { name: ESSAY_COPY.notes.save }),
    );
    await expect(await canvas.findByRole("alert")).toHaveTextContent(TOO_LONG);
  },
});

// Another member saved the note first: their text, and Save anyway.
export const Changed = meta.story({
  args: {
    onSave: fn(async () => ({
      kind: "problem" as const,
      text: ESSAY_COPY.notes.changed,
      latest: NEWER_TEXT,
    })),
  },
  play: async ({
    canvas,
    userEvent,
  }: Pick<StoryContext, "canvas" | "userEvent">): Promise<void> => {
    await userEvent.click(
      canvas.getByRole("button", { name: ESSAY_COPY.notes.save }),
    );
    await expect(await canvas.findByText(NEWER_TEXT)).toBeVisible();
  },
});
