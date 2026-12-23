import { QUICK_ADD_MAX_LENGTH } from "@/constants/features/passages/passages.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";
import { NEW_GRIMOIRE_COPY } from "@/copy/features/grimoires/grimoires.ts";
import { GRIMOIRES_PAGE_COPY } from "@/copy/features/grimoires/grimoires-page.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { formatCount } from "@/copy/shared/count.ts";
import type { QuickAddTextProblem } from "@/domain/features/passages/quick-add.ts";

const EMPTY = "Write something to add. Empty text can't be saved.";
const TOO_LONG: `Quick Add takes at most ${string} characters. Shorten it.` = `Quick Add takes at most ${formatCount(QUICK_ADD_MAX_LENGTH)} characters. Shorten it.`;

export const QUICK_ADD_COPY = {
  panelItem: "Quick Add",
  heading: "Quick Add",
  close: "Close Quick Add",
  intro: "Add a task to one of your grimoire's passages without opening it.",
  passageLabel: "Passage",
  choosePassage: "Choose a grimoire and a passage.",
  passageUnavailable:
    "That passage is no longer available in an Active grimoire.",
  tooLongForPassage:
    "A task takes one line of up to 200 characters. Shorten the text.",
  savedToPassage: (quest: string, list: string): string =>
    `Saved to ${list} in ${quest}.`,
  savedCheckedOff: (quest: string, list: string): string =>
    `Saved to ${list} in ${quest}, checked off.`,
  grimoireLabel: "Quick Add to",
  textLabel: PASSAGES_COPY.task,
  checkedOffLabel: "Add it checked off",
  checkedOffHint: "Adds the task as done today.",
  textHint: `Up to ${formatCount(QUICK_ADD_MAX_LENGTH)} characters.`,
  save: "Add",
  saving: "Adding…",
  problem: (problem: QuickAddTextProblem): typeof EMPTY | typeof TOO_LONG => {
    if (problem === "empty") {
      return EMPTY;
    }
    return TOO_LONG;
  },
  failed: "The text couldn't be added. Try again.",
  noGrimoires: `To use Quick Add, first add a grimoire. Go to ${GRIMOIRES_PAGE_COPY.name} and select ${NEW_GRIMOIRE_COPY.open}.`,
  noPassages: `To use Quick Add, first add a ${PASSAGES_COPY.kinds.task} passage. Open a grimoire and select ${GRIMOIRE_OVERVIEW_COPY.allPassages.newPassage}.`,
  noGrimoiresLink: `Go to ${GRIMOIRES_PAGE_COPY.name}`,
} as const;
