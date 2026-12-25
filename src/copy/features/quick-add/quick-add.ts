import {
  QUICK_ADD_MAX,
  TASK_LINE_MAX,
} from "@/constants/features/passages/passages.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";
import { NEW_GRIMOIRE_COPY } from "@/copy/features/grimoires/grimoires.ts";
import { GRIMOIRES_PAGE_COPY } from "@/copy/features/grimoires/grimoires-page.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { formatCount } from "@/copy/shared/count.ts";
import type { QuickAddTextProblem } from "@/domain/features/quick-add/quick-add.ts";

const EMPTY = "Write something to add. Empty text can’t be saved.";
const TOO_LONG: `Quick Add takes at most ${string} characters. Shorten it.` = `Quick Add takes at most ${formatCount(QUICK_ADD_MAX)} characters. Shorten it.`;

const QUICK_ADD_COPY = {
  panelItem: "Quick Add",
  heading: "Quick Add",
  close: "Close Quick Add",
  intro: "Add a task to any of your grimoires from here.",
  passageLabel: "Passage",
  choosePassage: "Choose a grimoire and a passage.",
  passageUnavailable: "This passage is no longer available.",
  tooLongForPassage: `A task takes one line of up to ${formatCount(TASK_LINE_MAX)} characters. Shorten the text.`,
  savedToPassage: (grimoire: string, passage: string): string =>
    `Added to ${passage} in ${grimoire}.`,
  savedCheckedOff: (grimoire: string, passage: string): string =>
    `Added to ${passage} in ${grimoire}, checked off.`,
  grimoireLabel: PASSAGES_COPY.fields.grimoire,
  textLabel: PASSAGES_COPY.task,
  checkedOffLabel: "Add it checked off",
  checkedOffHint: "The task counts as checked off today.",
  textHint: `Up to ${formatCount(QUICK_ADD_MAX)} characters.`,
  save: "Add",
  saving: "Adding…",
  problem: (problem: QuickAddTextProblem): typeof EMPTY | typeof TOO_LONG => {
    if (problem === "empty") {
      return EMPTY;
    }
    return TOO_LONG;
  },
  failed: "The task couldn’t be added. Try again.",
  loadFailed: "Quick Add couldn’t be opened. Try again.",
  noGrimoires: `To use Quick Add, first add a grimoire. Go to ${GRIMOIRES_PAGE_COPY.name} and select ${NEW_GRIMOIRE_COPY.open}.`,
  noPassages: `To use Quick Add, first add a ${PASSAGES_COPY.kinds.task} or ${PASSAGES_COPY.kinds.tally} passage. Open a grimoire and select ${GRIMOIRE_OVERVIEW_COPY.allPassages.newPassage}.`,
  noGrimoiresLink: `Go to ${GRIMOIRES_PAGE_COPY.name}`,
} as const;

export { QUICK_ADD_COPY };
