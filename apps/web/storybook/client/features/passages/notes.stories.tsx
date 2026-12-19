import { Notes } from "@/client/features/passages/notes.tsx";
import { ZOTERO_REFERENCE_ID } from "@/shared/domain/zotero/zotero.ts";
import preview from "../../../../.storybook/preview.tsx";
import { POPULATED_ZOTERO, QUEST_ID } from "../../../fixtures/zotero.ts";

const NOTES = POPULATED_ZOTERO.references.flatMap(({ notes }) => notes);

// A reference's margin notes, keyed by rubric numeral, with buttons to edit
// them and add another.
const meta = preview.meta({
  title: "Features/Passages/Notes",
  component: Notes,
  tags: ["autodocs"],
  args: {
    place: {
      questId: QUEST_ID,
      listId: POPULATED_ZOTERO.list.id,
      referenceId: ZOTERO_REFERENCE_ID.parse(
        "33333333-3333-4333-8333-333333333311",
      ),
    },
    entry: "Allen, The Naturalist in Britain",
    notes: NOTES,
    numerals: ["i", "ii"],
    open: true,
  },
});

export const Open = meta.story({});

export const Closed = meta.story({ args: { open: false } });

export const NoNotes = meta.story({ args: { notes: [], numerals: [] } });
