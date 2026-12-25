import preview from "#.storybook/preview.tsx";
import {
  ADDRESS,
  CITATION_COLLECTIONS,
  CURRENT_ID,
  CURRENT_PARAGRAPH,
  INTRO_PARAGRAPH,
  NEXT_PARAGRAPH,
  SECTION_ID,
  SECTIONS,
} from "#storybook/shared/essays.ts";
import { ParagraphEditor } from "@/components/features/essays/paragraph-editor.tsx";
import type { ParagraphView } from "@/domain/features/essays/paragraph.ts";

const PARAGRAPHS: readonly ParagraphView[] = [
  INTRO_PARAGRAPH,
  CURRENT_PARAGRAPH,
  NEXT_PARAGRAPH,
];

const meta = preview.meta({
  component: ParagraphEditor,
  args: {
    address: ADDRESS,
    title: "Herbariums and Local Knowledge",
  },
});

export const EditingWithCitation = meta.story({
  args: {
    target: { id: CURRENT_ID },
    view: {
      paragraphs: PARAGRAPHS,
      index: 1,
      current: CURRENT_PARAGRAPH,
      section: "Field Notes and Pressed Specimens",
      sectionId: SECTION_ID,
      sections: SECTIONS,
      canJoin: true,
      collections: CITATION_COLLECTIONS,
    },
  },
});

export const NewParagraph = meta.story({
  args: {
    target: { place: { kind: "inside", id: SECTION_ID } },
    view: {
      paragraphs: PARAGRAPHS,
      index: PARAGRAPHS.length,
      current: undefined,
      section: "Field Notes and Pressed Specimens",
      sectionId: SECTION_ID,
      sections: SECTIONS,
      canJoin: false,
      collections: CITATION_COLLECTIONS,
    },
  },
});
