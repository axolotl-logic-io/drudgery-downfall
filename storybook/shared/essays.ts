import type {
  Citation,
  CitationCollection,
} from "@/domain/features/essays/citation.ts";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type { EssayNote } from "@/domain/features/essays/essay-note.ts";
import type { EssayToolsView } from "@/domain/features/essays/essay-words.ts";
import { NODE_ID, type OutlineNode } from "@/domain/features/essays/outline.ts";
import type { ParagraphView } from "@/domain/features/essays/paragraph.ts";
import { PASSAGE_ID } from "@/domain/features/passages/passage.ts";
import { ZOTERO_REFERENCE_ID } from "@/domain/features/zotero/zotero.ts";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";

// Shared essay data for the stories of the essay outline and paragraph
// editor parts.

const ADDRESS: EssayAddress = {
  grimoireId: GRIMOIRE_ID.parse("22222222-2222-4222-8222-222222222701"),
  essayId: PASSAGE_ID.parse("22222222-2222-4222-8222-222222222702"),
};

const SECTION_ID = NODE_ID.parse("22222222-2222-4222-8222-222222222710");
const SUBSECTION_ID = NODE_ID.parse("22222222-2222-4222-8222-222222222711");
const INTRO_ID = NODE_ID.parse("22222222-2222-4222-8222-222222222712");
const CURRENT_ID = NODE_ID.parse("22222222-2222-4222-8222-222222222713");
const NEXT_ID = NODE_ID.parse("22222222-2222-4222-8222-222222222714");
const CITATION_ID = "22222222-2222-4222-8222-222222222720";
const REFERENCE_ID = ZOTERO_REFERENCE_ID.parse(
  "22222222-2222-4222-8222-222222222721",
);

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
    id: PASSAGE_ID.parse("22222222-2222-4222-8222-222222222703"),
    name: "Botanical Sources",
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

// An essay without a word goal, with seven days of totals, oldest first. The
// tools show the newest day first.
const DRAFT_VIEW: EssayToolsView = {
  count: 640,
  wordGoal: null,
  paragraphCount: 6,
  days: [
    { date: "2026-12-13", total: 310 },
    { date: "2026-12-14", total: 0 },
    { date: "2026-12-15", total: 220 },
    { date: "2026-12-16", total: -180 },
    { date: "2026-12-17", total: 95 },
    { date: "2026-12-18", total: 150 },
    { date: "2026-12-19", total: 80 },
  ],
  today: "2026-12-19",
};

// An essay with a word goal and a note, as the panel beside it takes them.
const PANEL_ESSAY: {
  readonly address: EssayAddress;
  readonly view: EssayToolsView;
  readonly notes: readonly EssayNote[];
} = {
  address: ADDRESS,
  view: { ...DRAFT_VIEW, wordGoal: 1000 },
  notes: [
    {
      id: "note-1",
      text: "Check the herbarium accession numbers before revising the second section.",
      createdAt: new Date("2026-12-18T16:30:00.000Z"),
    },
  ],
};

export {
  ADDRESS,
  CITATION,
  CITATION_COLLECTIONS,
  CURRENT_ID,
  CURRENT_PARAGRAPH,
  DRAFT_VIEW,
  INTRO_NODE,
  INTRO_PARAGRAPH,
  NEXT_NODE,
  NEXT_PARAGRAPH,
  NODES,
  PANEL_ESSAY,
  REFERENCE,
  SECTION_ID,
  SECTION_NODE,
  SECTIONS,
  SUBSECTION_NODE,
};
