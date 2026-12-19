import { EssayNotes } from "@/client/features/essays/essay-notes.tsx";
import type { EssayNote } from "@/shared/contracts/essays/essay-note.ts";
import { GRIMOIRE_ID } from "@/shared/domain/ids.ts";
import { PASSAGE_ID } from "@/shared/domain/passages/passage.ts";
import preview from "../../../../.storybook/preview.tsx";

const QUEST_ID = GRIMOIRE_ID.parse("22222222-2222-4222-8222-222222222501");
const ESSAY_ID = PASSAGE_ID.parse("22222222-2222-4222-8222-222222222502");

const NOTES: readonly EssayNote[] = [
  {
    id: "note-1",
    text: "Check Kew herbarium accession numbers before revising the second section.\nRemember to compare Shteir's discussion of floral calendars.",
    createdAt: new Date("2026-12-18T16:30:00.000Z"),
  },
  {
    id: "note-2",
    text: "Keep the conclusion focused on parish-level records rather than national societies.",
    createdAt: new Date("2026-12-15T10:15:00.000Z"),
  },
];

const meta = preview.meta({
  title: "Features/Essays/Essay Notes",
  component: EssayNotes,
  tags: ["autodocs"],
  args: {
    address: { questId: QUEST_ID, essayId: ESSAY_ID },
  },
});

export const WithNotes = meta.story({
  args: {
    notes: NOTES,
  },
});

export const Empty = meta.story({
  args: {
    notes: [],
  },
});
