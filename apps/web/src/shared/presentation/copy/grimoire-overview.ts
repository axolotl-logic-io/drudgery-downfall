import type { PassageKind } from "@/shared/domain/passages/passage.ts";
import { formatCount } from "./count.ts";
import { PASSAGES_COPY } from "./passages.ts";
import { ZOTERO_COPY } from "./zotero.ts";

// Under each kind's name in the New passage dialog.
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

// The pin button's name before the thing it pins, as the empty-state
// tutorials name it.
const PIN = "Pin";
const ALL_PASSAGES = "All passages";
const NEW_PASSAGE = "New passage";

const GRIMOIRE_OVERVIEW_COPY = {
  // The grimoire's pinned passages under its name, each shown in full, in the
  // order everyone in the grimoire gave them. Its heading counts them,
  // and its hint sits around the drag handle's grip.
  pinned: {
    title: "Pinned",
    count: (count: number): string => formatCount(count),
    dragHint: { before: "Drag", after: "to stack or pair passages" },
    // In place of the pinned passages while none is pinned.
    none: `To show a passage here in full, select ${PIN} next to it in ${ALL_PASSAGES}.`,
    // A pinned Zotero List passage's fold of its buried references.
    buried: (count: number): string => `${formatCount(count)} buried`,
    sections: "Sections",
  },
  // The pin buttons of a pinned passage and of the All passages table, named for
  // the passage.
  pinAction: PIN,
  pin: (list: string): string => `${PIN} ${list}`,
  unpin: (list: string): string => `Unpin ${list}`,
  // The table of every passage in the grimoire, under the pinned passages.
  allPassages: {
    title: ALL_PASSAGES,
    count: (count: number): string => formatCount(count),
    pinned: "Pinned",
    kind: PASSAGES_COPY.fields.kind,
    name: "Name",
    size: "Size",
    // Under the table: the button that opens the New passage dialog, and what
    // it says once a passage is made.
    newPassage: NEW_PASSAGE,
    // In place of the table while the grimoire has no passage.
    none: `To add a passage, select ${NEW_PASSAGE} below.`,
    made: (list: string): string => `Made ${list}.`,
  },
  // A pinned passage's button that opens its Add dialog, and the dialog's
  // title, named for its passage.
  addTo: (list: string): string => `${PASSAGES_COPY.addTask} to ${list}`,
  // The dialog a pinned passage's Add opens, which adds one task.
  adder: {
    text: PASSAGES_COPY.task,
    add: "Add",
    adding: "Adding…",
    // Why the text is refused: the passage has a task with that text.
    already: (text: string, done: boolean): string => {
      if (done) {
        return `“${text}” is already done.`;
      }
      return `“${text}” is already in this passage.`;
    },
  },
  // The dialog that New passage opens, which makes a passage of the chosen kind.
  newPassage: {
    title: "New passage",
    close: "Close",
    create: "Create passage",
    creating: "Creating the passage…",
    failed: "The passage wasn’t made. Try again.",
    hints: (kind: PassageKind): string => NEW_PASSAGE_HINTS[kind],
    // Under each kind's name on the first step's tiles.
    tiles: (kind: PassageKind): string => NEW_PASSAGE_TILES[kind],
    // The second step's title, for the kind chosen.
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
  // The panel beside the grimoire with its Timer and Essay tools.
  panel: {
    label: "Grimoire panel",
    expand: "Open grimoire panel",
    collapse: "Close grimoire panel",
  },
  // A passage's size beside its name: a task passage counts its open tasks.
  // A Zotero List passage counts its references.
  passageSize: (kind: PassageKind, count: number): string => {
    if (kind === "task") {
      return `${formatCount(count)} open`;
    }
    if (kind === "zotero-collection") {
      return ZOTERO_COPY.list.count(count);
    }
    return PASSAGES_COPY.itemCount(count);
  },
} as const;

export { GRIMOIRE_OVERVIEW_COPY };
