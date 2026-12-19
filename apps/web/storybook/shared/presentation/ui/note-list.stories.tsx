import {
  NoteBody,
  NoteEntry,
  NoteList,
} from "@/shared/presentation/ui/note-list.tsx";
import preview from "../../../../.storybook/preview.tsx";

const NOTES = [
  {
    text: "Ask the archivist about the 1890 accession ledger.",
    when: "2026-12-18",
    where: "Thesis",
  },
  {
    text: "The pressed ferns came from two collectors,\nnot one.",
    when: "2026-12-17",
    where: "Field Notes",
  },
] as const;

const meta = preview.meta({
  title: "Shared UI/Note List",
  component: NoteList,
  tags: ["autodocs"],
});

export const Margin = meta.story({
  render: () => (
    <NoteList>
      {NOTES.map((note) => (
        <NoteEntry key={note.text}>
          <NoteBody
            metadata={
              <>
                <span>{note.when}</span>
                <span>{note.where}</span>
              </>
            }
            text={note.text}
          />
        </NoteEntry>
      ))}
    </NoteList>
  ),
});

export const Item = meta.story({
  render: () => (
    <NoteList variant="item">
      {NOTES.map((note) => (
        <NoteEntry key={note.text}>
          <NoteBody
            item={true}
            metadata={<span>{note.when}</span>}
            text={note.text}
          />
        </NoteEntry>
      ))}
    </NoteList>
  ),
});
