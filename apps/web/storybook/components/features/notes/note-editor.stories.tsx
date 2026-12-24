import type { StoryContext } from "@storybook/nextjs-vite";
import { expect, fn } from "storybook/test";
import { NoteEditor } from "@/components/features/notes/note-editor.tsx";
import preview from "../../../../.storybook/preview.tsx";

const SAVE = "Save note";
const TOO_LONG = "The note is too long.";

const meta = preview.meta({
  component: NoteEditor,
  args: {
    label: "Note",
    initial: "Ask the archivist about the 1890 accession ledger.",
    maxLength: 2000,
    copy: {
      hint: "Each line becomes a paragraph.",
      save: SAVE,
      saving: "Saving note…",
      cancel: "Cancel",
      failed: "The note could not be saved.",
    },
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
    await userEvent.click(canvas.getByRole("button", { name: SAVE }));
    await expect(await canvas.findByRole("alert")).toHaveTextContent(TOO_LONG);
  },
});
