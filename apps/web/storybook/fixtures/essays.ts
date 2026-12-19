import type { EssayAddress } from "@/shared/contracts/essays/essay-address.ts";
import type {
  Citation,
  CitationCollection,
} from "@/shared/domain/essays/citation.ts";
import { NODE_ID, type OutlineNode } from "@/shared/domain/essays/outline.ts";
import { GRIMOIRE_ID } from "@/shared/domain/ids.ts";
import { PASSAGE_ID } from "@/shared/domain/passages/passage.ts";
import { ZOTERO_REFERENCE_ID } from "@/shared/domain/zotero/zotero.ts";
import type { ParagraphView } from "@/shared/presentation/essays/paragraph.ts";

// Shared essay data for the stories of the essay outline and paragraph
// editor parts.

const ADDRESS: EssayAddress = {
  questId: GRIMOIRE_ID.parse("22222222-2222-4222-8222-222222222701"),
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

const COLLECTIONS: readonly CitationCollection[] = [
  {
    id: PASSAGE_ID.parse("22222222-2222-4222-8222-222222222703"),
    name: "Botanical Sources",
    references: [
      {
        id: REFERENCE_ID,
        work: "work-shteir",
        entry: CITATION.entry,
        defaultText: "Shteir",
        href: CITATION.href,
        buried: false,
      },
    ],
  },
];

const INTRO_NODE: OutlineNode = {
  id: INTRO_ID,
  parentId: null,
  kind: "paragraph",
  content:
    "Botanical correspondence networks linked provincial collectors with urban herbariums across Britain.",
};

const SECTION_NODE: OutlineNode = {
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

const CURRENT_NODE: OutlineNode = {
  id: CURRENT_ID,
  parentId: SECTION_ID,
  kind: "paragraph",
  content: `Popular introductions to botany framed field collecting as both disciplined study and domestic craft ${CITATION_MARKER}.`,
};

const NEXT_NODE: OutlineNode = {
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
  text: "Botanical correspondence networks linked provincial collectors with urban herbariums across Britain.",
  version: 1,
  citations: [],
};

const CURRENT_PARAGRAPH: ParagraphView = {
  id: CURRENT_ID,
  section: "Field Notes and Pressed Specimens",
  text: `Popular introductions to botany framed field collecting as both disciplined study and domestic craft ${CITATION_MARKER}.`,
  version: 3,
  citations: [CITATION],
};

const NEXT_PARAGRAPH: ParagraphView = {
  id: NEXT_ID,
  section: "Field Notes and Pressed Specimens",
  text: "Surviving herbarium sheets preserve handwritten ink notes alongside each dried specimen.",
  version: 1,
  citations: [],
};

export {
  ADDRESS,
  CITATION,
  CITATION_MARKER,
  COLLECTIONS,
  CURRENT_ID,
  CURRENT_NODE,
  CURRENT_PARAGRAPH,
  INTRO_NODE,
  INTRO_PARAGRAPH,
  NEXT_NODE,
  NEXT_PARAGRAPH,
  NODES,
  SECTION_ID,
  SECTION_NODE,
  SECTIONS,
  SUBSECTION_ID,
  SUBSECTION_NODE,
};
