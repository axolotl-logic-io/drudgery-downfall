import { TASK_LINE_MAX } from "@/constants/features/passages/passages.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";
import { NEW_GRIMOIRE_COPY } from "@/copy/features/grimoires/grimoires.ts";
import { GRIMOIRES_PAGE_COPY } from "@/copy/features/grimoires/grimoires-page.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { formatCount } from "@/copy/shared/count.ts";

const QUICK_ADD_COPY = {
  panelItem: "Quick Add",
  heading: "Quick Add",
  close: "Close Quick Add",
  intro: "Add a task to any of your grimoires from here.",
  passageLabel: "Passage",
  choosePassage: "Choose a grimoire and a passage.",
  passageUnavailable: "This passage is no longer available.",
  savedToPassage: (grimoire: string, passage: string): string =>
    `Added to ${passage} in ${grimoire}.`,
  savedCheckedOff: (grimoire: string, passage: string): string =>
    `Added to ${passage} in ${grimoire}, checked off.`,
  grimoireLabel: PASSAGES_COPY.fields.grimoire,
  textLabel: PASSAGES_COPY.task,
  checkedOffLabel: "Add it checked off",
  checkedOffHint: "The task counts as checked off today.",
  textHint: `Up to ${formatCount(TASK_LINE_MAX)} characters.`,
  save: "Add",
  saving: "Adding…",
  // Words the message of an issue from TASK_TEXT.
  problem: (problem: string | undefined): string => {
    if (problem === "multiLine") {
      return "Keep the task on one line.";
    }
    if (problem === "tooLong") {
      return `Quick Add takes at most ${formatCount(TASK_LINE_MAX)} characters. Shorten it.`;
    }
    return "Write something to add. Empty text can’t be saved.";
  },
  failed: "The task couldn’t be added. Try again.",
  loadFailed: "Quick Add couldn’t be opened. Try again.",
  noGrimoires: `To use Quick Add, first add a grimoire. Go to ${GRIMOIRES_PAGE_COPY.name} and select ${NEW_GRIMOIRE_COPY.open}.`,
  noPassages: `To use Quick Add, first add a ${PASSAGES_COPY.kinds.task} or ${PASSAGES_COPY.kinds.tally} passage. Open a grimoire and select ${GRIMOIRE_OVERVIEW_COPY.allPassages.newPassage}.`,
  noGrimoiresLink: `Go to ${GRIMOIRES_PAGE_COPY.name}`,
} as const;

export { QUICK_ADD_COPY };
