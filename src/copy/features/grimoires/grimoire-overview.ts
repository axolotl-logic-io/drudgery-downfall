import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { formatCount } from "@/copy/shared/count.ts";
import type {
  Passage,
  PassageKind,
} from "@/domain/features/passages/passage.ts";

const NEW_PASSAGE_HINTS: Readonly<Record<PassageKind, string>> = {
  essay: "Outline sections and write paragraphs.",
  task: "Check off tasks once or set them to repeat.",
  tally: "Counts of something done each day.",
  "zotero-collection":
    "Works Cited entries from one of your Zotero collections.",
};

const NEW_PASSAGE_TILES: Readonly<Record<PassageKind, string>> = {
  essay: "An outline and prose",
  task: "To check off",
  tally: "Daily counts",
  "zotero-collection": "Works Cited from your library",
};

const PIN = "Pin";
const ALL_PASSAGES = "All passages";
const NEW_PASSAGE = "New passage";

const GRIMOIRE_OVERVIEW_COPY = {
  pinned: {
    title: "Pinned passages",
    none: `To show a passage here in full, select ${PIN} next to it in ${ALL_PASSAGES}.`,
    buried: (count: number): string => `${formatCount(count)} buried`,
    sections: "Sections",
  },
  pinAction: PIN,
  pin: (passage: string): string => `${PIN} ${passage}`,
  unpin: (passage: string): string => `Unpin ${passage}`,
  allPassages: {
    title: ALL_PASSAGES,
    newPassage: NEW_PASSAGE,
    none: `To add a passage, select ${NEW_PASSAGE} below.`,
    made: (passage: string): string => `Created ${passage}.`,
  },
  addTo: ({ name, type }: Pick<Passage, "name" | "type">): string =>
    `${PASSAGES_COPY.wordsOf(type).addTask} to ${name}`,
  adder: {
    add: "Add",
    adding: "Adding…",
    already: (text: string, isCheckedOff: boolean): string => {
      if (isCheckedOff) {
        return `“${text}” is already checked off.`;
      }
      return `“${text}” is already in this passage.`;
    },
  },
  newPassage: {
    title: "New passage",
    close: "Close",
    create: "Create passage",
    creating: "Creating the passage…",
    failed: "The passage couldn’t be created. Try again.",
    hints: (kind: PassageKind): string => NEW_PASSAGE_HINTS[kind],
    tiles: (kind: PassageKind): string => NEW_PASSAGE_TILES[kind],
    titleOf: (kind: PassageKind): string =>
      `New passage · ${PASSAGES_COPY.kinds[kind]}`,
    steps: "Steps",
    kind: PASSAGES_COPY.fields.kind,
    details: "Details",
    kindLegend: "Kind of passage",
    next: "Next",
    back: "Back",
    cancel: "Cancel",
    loadingZotero: "Opening Zotero setup…",
  },
  panel: {
    label: "Grimoire panel",
    expand: "Open grimoire panel",
    collapse: "Close grimoire panel",
  },
  passageSize: (kind: PassageKind, count: number): string => {
    if (kind === "task") {
      return `${formatCount(count)} open`;
    }
    return PASSAGES_COPY.wordsOf(kind).taskCount(count);
  },
} as const;

export { GRIMOIRE_OVERVIEW_COPY };
