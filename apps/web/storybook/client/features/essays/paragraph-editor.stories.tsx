import { ParagraphEditor } from "@/client/features/essays/paragraph-editor.tsx";
import type {
  Citation,
  CitationCollection,
} from "@/shared/domain/essays/citation.ts";
import { NODE_ID, type OutlineNode } from "@/shared/domain/essays/outline.ts";
import { GRIMOIRE_ID } from "@/shared/domain/ids.ts";
import { PASSAGE_ID } from "@/shared/domain/passages/passage.ts";
import { ZOTERO_REFERENCE_ID } from "@/shared/domain/zotero/zotero.ts";
import type { ParagraphView } from "@/shared/presentation/essays/paragraph.ts";
import preview from "../../../../.storybook/preview.tsx";

const QUEST_ID = GRIMOIRE_ID.parse("22222222-2222-4222-8222-222222222301");
const ESSAY_ID = PASSAGE_ID.parse("22222222-2222-4222-8222-222222222302");
const ZOTERO_PASSAGE_ID = PASSAGE_ID.parse(
  "22222222-2222-4222-8222-222222222303",
);
const SECTION_ID = NODE_ID.parse("22222222-2222-4222-8222-222222222310");
const FIRST_PARA_ID = NODE_ID.parse("22222222-2222-4222-8222-222222222311");
const CURRENT_PARA_ID = NODE_ID.parse("22222222-2222-4222-8222-222222222312");
const NEXT_PARA_ID = NODE_ID.parse("22222222-2222-4222-8222-222222222313");
const CITATION_ID = "22222222-2222-4222-8222-222222222320";
const REF_ID = ZOTERO_REFERENCE_ID.parse(
  "22222222-2222-4222-8222-222222222321",
);

const CITATION_MARKER = `\uFFFC${CITATION_ID}\uFFFC`;

const CITATION: Citation = {
  id: CITATION_ID,
  text: "Shteir 112",
  referenceId: REF_ID,
  href: "https://www.zotero.org/groups/example/items/ABC12345",
  entry: [
    { text: "Shteir, Ann B. ", italic: false },
    { text: "Cultivating Women, Cultivating Science", italic: true },
    { text: ". Johns Hopkins UP, 1996.", italic: false },
  ],
  defaultText: "Shteir",
  ownText: "Shteir 112",
};

const COLLECTIONS: readonly CitationCollection[] = [
  {
    id: ZOTERO_PASSAGE_ID,
    name: "Botanical Sources",
    references: [
      {
        id: REF_ID,
        work: "work-shteir",
        entry: CITATION.entry,
        defaultText: "Shteir",
        href: CITATION.href,
        buried: false,
      },
    ],
  },
];

const SECTIONS: readonly OutlineNode[] = [
  {
    id: SECTION_ID,
    parentId: null,
    kind: "section",
    name: "Field Notes and Pressed Specimens",
  },
];

const PARAGRAPHS: readonly ParagraphView[] = [
  {
    id: FIRST_PARA_ID,
    section: "Introduction",
    text: "Botanical correspondence networks linked provincial collectors with urban herbariums across Britain.",
    version: 1,
    citations: [],
  },
  {
    id: CURRENT_PARA_ID,
    section: "Field Notes and Pressed Specimens",
    text: `Popular introductions to botany framed field collecting as both disciplined study and domestic craft ${CITATION_MARKER}.`,
    version: 3,
    citations: [CITATION],
  },
  {
    id: NEXT_PARA_ID,
    section: "Field Notes and Pressed Specimens",
    text: "Surviving herbarium sheets preserve handwritten ink notes alongside each dried specimen.",
    version: 1,
    citations: [],
  },
];

const meta = preview.meta({
  title: "Features/Essays/Paragraph Editor",
  component: ParagraphEditor,
  tags: ["autodocs"],
  args: {
    address: { questId: QUEST_ID, essayId: ESSAY_ID },
    title: "Herbariums and Local Knowledge",
  },
});

export const EditingWithCitation = meta.story({
  args: {
    target: { id: CURRENT_PARA_ID },
    view: {
      paragraphs: PARAGRAPHS,
      index: 1,
      current: PARAGRAPHS[1],
      section: "Field Notes and Pressed Specimens",
      sectionId: SECTION_ID,
      sections: SECTIONS,
      canJoin: true,
      collections: COLLECTIONS,
    },
  },
});

export const NewParagraph = meta.story({
  args: {
    target: { inside: SECTION_ID },
    view: {
      paragraphs: PARAGRAPHS,
      index: PARAGRAPHS.length,
      current: undefined,
      section: "Field Notes and Pressed Specimens",
      sectionId: SECTION_ID,
      sections: SECTIONS,
      canJoin: false,
      collections: COLLECTIONS,
    },
  },
});
