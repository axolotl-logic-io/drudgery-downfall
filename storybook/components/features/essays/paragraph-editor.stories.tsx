import preview from "#.storybook/preview.tsx";
import {
  ADDRESS,
  CITATION_COLLECTIONS,
  CURRENT_PARAGRAPH,
  INTRO_PARAGRAPH,
  NEXT_PARAGRAPH,
  SECTION_ID,
  SECTION_NODE,
  SECTIONS,
} from "#storybook/shared/essays.ts";
import { ParagraphEditor } from "@/components/features/essays/paragraph-editor.tsx";
import type {
  ParagraphEditorView,
  ParagraphView,
} from "@/domain/features/essays/paragraph.ts";

const PARAGRAPHS: readonly ParagraphView[] = [
  INTRO_PARAGRAPH,
  CURRENT_PARAGRAPH,
  NEXT_PARAGRAPH,
];

const SECTION_VIEW: Omit<ParagraphEditorView, "index" | "current" | "canJoin"> =
  {
    paragraphs: PARAGRAPHS,
    section: SECTION_NODE.name,
    sectionId: SECTION_ID,
    sections: SECTIONS,
    collections: CITATION_COLLECTIONS,
  };

const meta = preview.meta({
  component: ParagraphEditor,
  args: {
    address: ADDRESS,
    title: "Herbariums and Local Knowledge",
  },
});

export const EditingWithCitation = meta.story({
  args: {
    target: { id: CURRENT_PARAGRAPH.id },
    view: {
      ...SECTION_VIEW,
      index: 1,
      current: CURRENT_PARAGRAPH,
      canJoin: false,
    },
  },
});

// A paragraph with another before it in its section, which it can join.
export const EditingWithJoin = meta.story({
  args: {
    target: { id: NEXT_PARAGRAPH.id },
    view: {
      ...SECTION_VIEW,
      index: 2,
      current: NEXT_PARAGRAPH,
      canJoin: true,
    },
  },
});

export const NewParagraph = meta.story({
  args: {
    target: { place: { kind: "inside", id: SECTION_ID } },
    view: {
      ...SECTION_VIEW,
      index: PARAGRAPHS.length,
      current: undefined,
      canJoin: false,
    },
  },
});
