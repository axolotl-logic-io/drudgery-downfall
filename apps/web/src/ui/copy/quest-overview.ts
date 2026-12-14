import type { ListType } from "@/lists/list.ts";
import { formatCount } from "./count.ts";
import { LISTS_COPY } from "./lists.ts";
import { ZOTERO_COPY } from "./zotero.ts";

// Under each type's name in the New passage dialog.
const NEW_LIST_HINTS: Readonly<Record<ListType, string>> = {
  essay: "Outline topics and write paragraphs.",
  task: "Check off tasks once or set them to repeat.",
  plain: "Anything to keep, one line each.",
  "quick-note": "Thoughts of up to 1000 characters, each with its date.",
  tally: "Counts of something done each day.",
  date: "Days to keep in mind, such as deadlines and birthdays, in day order.",
  "zotero-collection":
    "Works Cited entries from one of your Zotero collections.",
};

const NEW_LIST_TILES: Readonly<Record<ListType, string>> = {
  essay: "An outline and prose",
  task: "To check off",
  plain: "To keep",
  "quick-note": "Dated thoughts",
  tally: "Daily counts",
  date: "Days ahead",
  "zotero-collection": "Works Cited from your library",
};

const QUEST_OVERVIEW_COPY = {
  private: "Private",
  // The grimoire's pinned passages under its name, each shown in full, in the
  // order everyone in the grimoire gave them. Its heading counts them,
  // and its hint sits around the drag handle's grip.
  pinned: {
    title: "Pinned",
    count: (count: number): string => formatCount(count),
    dragHint: { before: "Drag", after: "to stack or pair passages" },
    // In place of the pinned passages while none is pinned.
    none: "Pin a passage from All passages to show it here in full.",
    // A pinned Zotero Collection passage's fold of its buried references.
    buried: (count: number): string => `${formatCount(count)} buried`,
    topics: "Topics",
  },
  // The pin buttons of a pinned passage and of the All passages table, named for
  // the passage.
  pin: (list: string): string => `Pin ${list}`,
  unpin: (list: string): string => `Unpin ${list}`,
  // The table of every passage in the grimoire, under the pinned passages.
  allLists: {
    title: "All passages",
    count: (count: number): string => formatCount(count),
    pinned: "Pinned",
    type: "Type",
    name: "Name",
    size: "Size",
    // Under the table: the button that opens the New passage dialog, and what
    // it says once a passage is made.
    newList: "New passage",
    made: (list: string): string => `Made ${list}.`,
  },
  // A pinned passage's button that opens its Add dialog, and the dialog's
  // title, named for its passage.
  addTo: (type: ListType, list: string): string =>
    `${LISTS_COPY.addListItem(type)} to ${list}`,
  // The dialog a pinned passage's Add opens, which adds one spell.
  adder: {
    text: (type: ListType): "Task" | "Prophecy" | "Spell" =>
      LISTS_COPY.itemLabel(type),
    add: "Add",
    adding: "Adding…",
    // Why the text is refused: the passage has a spell with that text.
    already: (text: string, done: boolean): string => {
      if (done) {
        return `“${text}” is already done.`;
      }
      return `“${text}” is already in this passage.`;
    },
  },
  // The dialog that New passage opens, which makes a passage of the chosen type.
  newList: {
    title: "New passage",
    close: "Close",
    create: "Create passage",
    creating: "Creating the passage…",
    failed: "The passage wasn’t made. Try again.",
    hints: (type: ListType): string => NEW_LIST_HINTS[type],
    // Under each kind's name on the first step's tiles.
    tiles: (type: ListType): string => NEW_LIST_TILES[type],
    // The second step's title, for the kind chosen.
    titleOf: (type: ListType): string =>
      `New passage · ${LISTS_COPY.types[type]}`,
    steps: "Steps",
    kind: "Kind",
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
  // A Zotero Collection passage counts its references.
<<<<<<< HEAD
  listSize: (type: ListType, count: number): string => {
=======
  listSize: (
    type: ListType,
    { total, open }: { readonly total: number; readonly open: number },
  ): string => {
>>>>>>> f98e8f63bc238ecac98140dcdd91a9164f0b2237
    if (type === "task") {
      return `${formatCount(count)} open`;
    }
    if (type === "zotero-collection") {
      return ZOTERO_COPY.list.count(count);
    }
    return LISTS_COPY.itemCount(type, count);
  },
};

export { QUEST_OVERVIEW_COPY };
