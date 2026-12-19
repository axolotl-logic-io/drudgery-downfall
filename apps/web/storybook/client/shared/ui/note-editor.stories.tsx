import { fn } from "storybook/test";
import { NoteEditor } from "@/client/shared/ui/note-editor.tsx";
import preview from "../../../../.storybook/preview.tsx";

const meta = preview.meta({
  title: "Shared UI/Note Editor",
  component: NoteEditor,
  tags: ["autodocs"],
  args: {
    label: "Note",
    initial: "Ask the archivist about the 1890 accession ledger.",
    maxLength: 2000,
    copy: {
      hint: "Each line becomes a paragraph.",
      save: "Save note",
      saving: "Saving note…",
      cancel: "Cancel",
      failed: "The note could not be saved.",
    },
    onSave: fn(async () => ({ ok: true })),
    onDone: fn(),
  },
});

export const Editing = meta.story({});

export const Empty = meta.story({
  args: { initial: "" },
});

export const Item = meta.story({
  args: { item: true },
});

export const SaveFails = meta.story({
  args: {
    onSave: fn(async () => ({ ok: false, message: "The note is too long." })),
  },
});
