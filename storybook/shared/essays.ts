import { CHAPTER_TWO, SOURCES, TODAY } from "#storybook/shared/passages.ts";
import type { Citation, CitationCollection } from "@/domain/features/essays/citation.ts";
import type { EssayExport } from "@/domain/features/essays/essay-export.ts";
import type { EssayNote } from "@/domain/features/essays/essay-note.ts";
import type { EssayOutline } from "@/domain/features/essays/essay-outline.ts";
import type { EssayToolsView } from "@/domain/features/essays/essay-words.ts";
import { NODE_ID, type OutlineNode } from "@/domain/features/essays/outline.ts";
import type { ParagraphEditorView, ParagraphView } from "@/domain/features/essays/paragraph.ts";
import { ZOTERO_REFERENCE_ID } from "@/domain/features/zotero/zotero.ts";

const SECTION_ID = NODE_ID.parse("22222222-2222-4222-8222-222222222710");
const SUBSECTION_ID = NODE_ID.parse("22222222-2222-4222-8222-222222222711");
const INTRO_ID = NODE_ID.parse("22222222-2222-4222-8222-222222222712");
const CURRENT_ID = NODE_ID.parse("22222222-2222-4222-8222-222222222713");
const NEXT_ID = NODE_ID.parse("22222222-2222-4222-8222-222222222714");
const CITATION_ID = "22222222-2222-4222-8222-222222222720";
const REFERENCE_ID = ZOTERO_REFERENCE_ID.parse("22222222-2222-4222-8222-222222222721");

const CITATION_MARKER = `\uFFFC${CITATION_ID}\uFFFC`;

const CITATION: Citation = {
  id: CITATION_ID,
  text: "Shteir 112",
  referenceId: REFERENCE_ID,
  href: "https://www.zotero.org/groups/example/items/ABC12345",
  entry: [
    { text: "Shteir, Ann B. ", italic: false },
    { text: "Cultivating Women, Cultivating Science", italic: true },
    { text: ". Johns Hopkins UP, 1996.", italic: false },
  ],
  defaultText: "Shteir",
  ownText: "Shteir 112",
};

const REFERENCE: CitationCollection["references"][number] = {
  id: REFERENCE_ID,
  work: "work-shteir",
  entry: CITATION.entry,
  defaultText: "Shteir",
  href: CITATION.href,
  buried: false,
};

const CITATION_COLLECTIONS: readonly CitationCollection[] = [
  {
    id: SOURCES.id,
    name: SOURCES.name ?? "",
    references: [REFERENCE],
  },
];

type SectionNode = Extract<OutlineNode, { readonly kind: "section" }>;
type ParagraphNode = Extract<OutlineNode, { readonly kind: "paragraph" }>;

const INTRO_NODE: ParagraphNode = {
  id: INTRO_ID,
  parentId: null,
  kind: "paragraph",
  content:
    "Botanical correspondence networks linked provincial collectors with urban herbariums across Britain.",
};

const SECTION_NODE: SectionNode = {
  id: SECTION_ID,
  parentId: null,
  kind: "section",
  name: "Field Notes and Pressed Specimens",
};

const SUBSECTION_NODE: OutlineNode = {
  id: SUBSECTION_ID,
  parentId: SECTION_ID,
  kind: "section",
  name: "Herbarium Labeling Practices",
};

const CURRENT_NODE: ParagraphNode = {
  id: CURRENT_ID,
  parentId: SECTION_ID,
  kind: "paragraph",
  content: `Popular introductions to botany framed field collecting as both disciplined study and domestic craft ${CITATION_MARKER}.`,
};

const NEXT_NODE: ParagraphNode = {
  id: NEXT_ID,
  parentId: SECTION_ID,
  kind: "paragraph",
  content:
    "Surviving herbarium sheets preserve handwritten ink notes alongside each dried specimen.",
};

const NODES: readonly OutlineNode[] = [
  INTRO_NODE,
  SECTION_NODE,
  SUBSECTION_NODE,
  CURRENT_NODE,
  NEXT_NODE,
];

const SECTIONS: readonly OutlineNode[] = [SECTION_NODE, SUBSECTION_NODE];

const INTRO_PARAGRAPH: ParagraphView = {
  id: INTRO_ID,
  section: null,
  text: INTRO_NODE.content,
  version: 1,
  citations: [],
};

const CURRENT_PARAGRAPH: ParagraphView = {
  id: CURRENT_ID,
  section: SECTION_NODE.name,
  text: CURRENT_NODE.content,
  version: 3,
  citations: [CITATION],
};

const NEXT_PARAGRAPH: ParagraphView = {
  id: NEXT_ID,
  section: SECTION_NODE.name,
  text: NEXT_NODE.content,
  version: 1,
  citations: [],
};

const PARAGRAPHS: readonly ParagraphView[] = [INTRO_PARAGRAPH, CURRENT_PARAGRAPH, NEXT_PARAGRAPH];

const OUTLINE: EssayOutline = {
  nodes: NODES,
  lastEdited: CURRENT_ID,
  wordGoal: 1000,
  previews: {
    [INTRO_ID]: INTRO_NODE.content,
    [CURRENT_ID]: CURRENT_NODE.content.replace(CITATION_MARKER, `(${CITATION.text})`),
    [NEXT_ID]: NEXT_NODE.content,
  },
};

const PARAGRAPH: ParagraphEditorView = {
  paragraphs: PARAGRAPHS,
  index: 1,
  current: CURRENT_PARAGRAPH,
  section: SECTION_NODE.name,
  sectionId: SECTION_ID,
  sections: SECTIONS,
  canJoin: true,
  collections: CITATION_COLLECTIONS,
};

const TOOLS: EssayToolsView = {
  count: 640,
  wordGoal: 1000,
  paragraphCount: PARAGRAPHS.length,
  days: [
    { date: "2026-12-13", total: 310 },
    { date: "2026-12-14", total: 0 },
    { date: "2026-12-15", total: 220 },
    { date: "2026-12-16", total: -180 },
    { date: "2026-12-17", total: 95 },
    { date: "2026-12-18", total: 150 },
    { date: TODAY, total: 80 },
  ],
  today: TODAY,
};

const NOTES: readonly EssayNote[] = [
  {
    id: "note-1",
    text: "Check the herbarium accession numbers before revising the second section.",
    createdAt: new Date("2026-12-18T16:30:00.000Z"),
  },
];

const INTRODUCTION_ID = NODE_ID.parse("22222222-2222-4222-8222-222222222411");
const GUIDES_ID = NODE_ID.parse("22222222-2222-4222-8222-222222222412");
const MARGINALIA_ID = NODE_ID.parse("22222222-2222-4222-8222-222222222413");
const SPECIMENS_ID = NODE_ID.parse("22222222-2222-4222-8222-222222222414");

const EXPORT: EssayExport = {
  title: CHAPTER_TWO.name ?? "",
  body: [
    { id: INTRODUCTION_ID, kind: "section", depth: 1, text: "Introduction" },
    {
      id: GUIDES_ID,
      kind: "paragraph",
      text: "Nineteenth-century botanical field guides invited provincial collectors into a shared correspondence network (Shteir 112).",
    },
    {
      id: MARGINALIA_ID,
      kind: "section",
      depth: 1,
      text: "Marginalia and Dates",
    },
    {
      id: SPECIMENS_ID,
      kind: "paragraph",
      text: "Pressed specimens kept dates of bloom alongside habitat notes, forming an archive of seasonal change across decades (Allen 48).",
    },
  ],
  omitted: [],
  worksCited: [
    {
      key: "allen",
      entry: [
        { text: "Allen, David Elliston. ", italic: false },
        { text: "The Naturalist in Britain: A Social History", italic: true },
        { text: ". Princeton UP, 1994.", italic: false },
      ],
    },
    {
      key: "shteir",
      entry: [
        { text: "Shteir, Ann B. ", italic: false },
        { text: "Cultivating Women, Cultivating Science", italic: true },
        { text: ". Johns Hopkins UP, 1996.", italic: false },
      ],
    },
  ],
};

export { CURRENT_ID, EXPORT, NODES, NOTES, OUTLINE, PARAGRAPH, TOOLS };
