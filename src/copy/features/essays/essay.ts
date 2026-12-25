import {
  CITATION_TEXT_MAX,
  ESSAY_WORD_GOAL_MAX,
  PARAGRAPH_MAX,
  WORDS_PER_PARAGRAPH,
} from "@/constants/features/essays/essays.ts";
import { NOTE_MAX } from "@/constants/features/notes/notes.ts";
import { PASSAGE_WORD_MAX } from "@/constants/features/passages/passages.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";
import {
  characterLimit,
  formatCount,
  formatQuantity,
} from "@/copy/shared/count.ts";

const PARAGRAPH = "+ Paragraph";
const SECTION = "+ Section";
const ADD_NOTE = "Add a note";
const ZOTERO_LIST: string = PASSAGES_COPY.kinds["zotero-collection"];

function wordCount(count: number): string {
  return formatCount(count);
}

function wordUnit(count: number): "word" | "words" {
  if (count === 1) {
    return "word";
  }
  return "words";
}

function words(count: number): string {
  return `${wordCount(count)} ${wordUnit(count)}`;
}

function paragraphs(count: number): string {
  return formatQuantity(count, "paragraph", "paragraphs");
}

const ESSAY_COPY = Object.freeze({
  words,
  wordCount,
  wordUnit,
  paragraphs,
  summary: (count: number, paragraphCount: number): string =>
    `${words(count)} · ${paragraphs(paragraphCount)}`,
  sectionCount: (count: number): string => `${formatCount(count)} ¶`,
  outline: "Outline",
  essayTotal: "Essay total",
  goals: "Essay goals",
  wordGoal: "Word goal",
  paragraphGoal: "Paragraph goal",
  wordGoalHint: "Leave blank to remove the goal.",
  invalidWordGoal: `Enter a whole number from 1 to ${formatCount(ESSAY_WORD_GOAL_MAX)}.`,
  paragraphGoalPreview: (count: number): string =>
    `Paragraph goal · ${paragraphs(count)} at ${formatCount(WORDS_PER_PARAGRAPH)} words each, rounded up.`,
  goalReached: "Goal reached",
  goalRemaining: (amount: string): string => `${amount} to go`,
  wordGoalProgress: (count: number, goal: number): string =>
    `${formatCount(count)} of ${words(goal)}`,
  paragraphGoalProgress: (count: number, goal: number): string =>
    `${formatCount(count)} of ${paragraphs(goal)}`,
  export: "Export",
  exportFormats: "Export format",
  rich: "Rich",
  plain: "Plain",
  markdown: "Markdown",
  word: "Word",
  sectionHeadings: "Section headings",
  sectionsOmitted: (names: readonly string[]): string =>
    `Left out ${names.join(", ")} because there are no paragraphs.`,
  worksCited: "Works Cited",
  copy: "Copy",
  copied: "Copied.",
  clipboardRefused:
    "Couldn’t copy to the clipboard. The preview text is selected so you can copy it.",
  download: (filename: string): string => `Download ${filename}`,
  preparingDownload: "Preparing download…",
  downloadFailed: "Couldn’t prepare the download. Try again.",
  // In place of an empty outline, on the essay's page and its pinned card.
  empty: `To start writing, select ${PARAGRAPH} or ${SECTION} below.`,
  pinnedEmpty: `To start writing, open this essay and select ${PARAGRAPH} or ${SECTION}.`,
  lastEdited: "Last edited paragraph",
  write: "Write",
  paragraph: PARAGRAPH,
  section: SECTION,
  dayTotals: "Day totals",
  today: "Today",
  dock: "Essay actions",
  addSection: "Add section",
  sectionName: "Section name",
  sectionNameHint: characterLimit(PASSAGE_WORD_MAX),
  // Words the message of an issue from PASSAGE_WORD.
  sectionNameProblem: (problem: string | undefined): string => {
    if (problem === "multiLine") {
      return "Keep the section name on one line.";
    }
    if (problem === "tooLong") {
      return `Use a shorter name, of at most ${formatCount(PASSAGE_WORD_MAX)} characters.`;
    }
    return "A section needs a name.";
  },
  sectionAdded: "Section added.",
  sectionRenamed: "Section renamed.",
  paragraphText: "Paragraph text",
  paragraphPlace: (place: number, count: number): string =>
    `¶ ${formatCount(place)} / ${formatCount(count)}`,
  backToEssay: (title: string): string => `Back to ${title}`,
  paragraphDock: "Paragraph editor actions",
  previous: "Previous",
  next: "Next",
  context: "Context",
  contextSection: (position: string, section: string): string =>
    `${position} · ${section}`,
  contextTitle: "Show around this paragraph",
  contextModes: {
    none: "None",
    before: "Before",
    after: "After",
    both: "Both",
    all: "All paragraphs",
  },
  cite: "Cite",
  citationPicker: "Find a citation",
  citationSearch: "Search author or title",
  citation: "Citation",
  citationName: (text: string): string => `Citation: ${text}`,
  missingCitationName: (name: string): string => `${name}, no longer in Zotero`,
  citationText: "Citation text",
  citationPreview: (text: string): string => `(${text})`,
  defaultCitationText: (text: string): string =>
    `Default: ${text} · Clear to use the default`,
  citationLength: `Use one line of up to ${formatCount(CITATION_TEXT_MAX)} characters.`,
  citationDone: "Done",
  openInZotero: "Open in Zotero",
  noLongerInZotero: "no longer in Zotero",
  replaceCitation: "Find a replacement",
  noCitationCollections: `To cite a work, first add a ${ZOTERO_LIST} passage. On the grimoire’s page, select ${GRIMOIRE_OVERVIEW_COPY.allPassages.newPassage}, then select ${ZOTERO_LIST}.`,
  noMatchingReferences: "No references match.",
  noReferences: `To cite a work, add it to the collection in Zotero, then select ${ZOTERO_COPY.list.sync} on its ${ZOTERO_LIST} passage.`,
  citationNeedsSync: "Sync the Zotero List passage for default citation text.",
  referenceUnavailable:
    "A reference changed while you were writing. Remove its citation, then save again.",
  buriedMatches: (count: number): string => {
    if (count === 1) {
      return "1 buried reference matches";
    }
    return `${formatCount(count)} buried references match`;
  },
  buriedReferences: (count: number): string =>
    formatQuantity(count, "buried reference", "buried references"),
  showBuried: "Show",
  hideBuried: "Hide",
  join: "Join with previous paragraph",
  paragraphSaved: "Paragraph saved.",
  paragraphLength: `Each paragraph can hold up to ${formatCount(PARAGRAPH_MAX)} characters.`,
  paragraphFailed: "The paragraph couldn’t be saved. Try again.",
  unsaved: "Save your changes before leaving?",
  saveAndLeave: "Save and leave",
  discard: "Discard changes",
  keepWriting: "Keep writing",
  conflict: "This paragraph changed while you were writing.",
  savedText: "Newer saved text",
  savedBy: (writer: string): string => `Saved by ${writer}`,
  unknownWriter: "Unknown writer",
  paragraphRemoved: "This paragraph was removed.",
  saveAnyway: "Save anyway",
  acceptNewerText: "Use theirs",
  title: "Essay title",
  save: "Save",
  close: "Close",
  actions: (node: string): string => `Actions for ${node}`,
  up: "Move up",
  down: "Move down",
  moveTo: "Move to section",
  destination: "Destination",
  noSection: "No section",
  rename: "Rename",
  insertAfter: "Insert paragraph after",
  insertParagraphInside: "Insert paragraph inside",
  insertSectionInside: "Insert section inside",
  remove: "Remove",
  removeEssay: "Remove essay",
  removeTitle: "Remove this essay?",
  removeConfirm:
    "This removes its outline, paragraphs and notes. This can’t be undone.",
  cancel: "Cancel",
  undo: "Undo",
  removed: "Removed from the outline.",
  restored: "Restored to the outline.",
  moved: "Moved in the outline.",
  essayUnavailable: "This essay is no longer available.",
  nodeUnavailable: "This section or paragraph is no longer available.",
  paragraphUnavailable: "This paragraph is no longer available.",
  paragraphPlaceUnavailable:
    "The place for this paragraph is no longer available.",
  destinationMissing: "The destination is no longer available.",
  cycle: "A section can’t move into itself or a section inside it.",
  failed: "The change to your essay couldn’t be saved. Try again.",
  // The page stays open with any text the user hasn't saved.
  signedOut:
    "You’re signed out, so this couldn’t be saved. Sign in again in another tab, then try again here.",
  // The Notes tab of the grimoire panel on an essay's pages.
  notes: {
    heading: "Essay notes",
    add: ADD_NOTE,
    field: "Note",
    edit: "Edit",
    remove: "Remove",
    // The visible word comes first, so voice control finds the button by it.
    editNote: (excerpt: string): string => `Edit note “${excerpt}”`,
    removeNote: (excerpt: string): string => `Remove note “${excerpt}”`,
    save: "Save note",
    saving: "Saving…",
    cancel: "Cancel",
    hint: "Everyone who can edit the essay sees its notes.",
    empty: `To add a note, select ${ADD_NOTE} above.`,
    problem: `Write the note in 1 to ${formatCount(NOTE_MAX)} characters.`,
    added: "Note added.",
    saved: "Note saved.",
    removed: "Note removed.",
    restored: "Note restored.",
    unavailable: "This note is no longer available.",
    changed: "This note changed while you were writing.",
    failed: "The note couldn’t be saved. Try again.",
    // The database couldn’t add, edit, remove or restore a note.
    changeFailed:
      "The change to your essay’s notes couldn’t be saved. Try again.",
    removeFailed: "The note couldn’t be removed. Try again.",
    restoreFailed: "The note couldn’t be restored.",
  },
});

export { ESSAY_COPY };
