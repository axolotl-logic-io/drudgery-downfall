import {
  QUICK_ADD_MAX_LENGTH,
  type QuickAddTextProblem,
} from "@/lists/quick-add.ts";
import { formatCount } from "./count.ts";
import { LISTS_COPY } from "./lists.ts";

const EMPTY = "Write something to add. Empty text can't be saved.";
const TOO_LONG: `Quick Add takes at most ${string} characters. Shorten it.` = `Quick Add takes at most ${formatCount(QUICK_ADD_MAX_LENGTH)} characters. Shorten it.`;

export const QUICK_ADD_COPY = {
  panelItem: "Quick Add",
  heading: "Quick Add",
  close: "Close Quick Add",
  intro: "Add a spell to one of your grimoire's passages without opening it.",
  listLabel: "Passage",
  chooseList: "Choose a grimoire and a passage.",
  listUnavailable: "That passage is no longer available in an Active grimoire.",
  tooLongForList:
    "That passage takes one line of up to 200 characters. Shorten the text or choose a Notes passage.",
  savedToList: (quest: string, list: string): string =>
    `Saved to ${list} in ${quest}.`,
  savedCheckedOff: (quest: string, list: string): string =>
    `Saved to ${list} in ${quest}, checked off.`,
  questLabel: "Quick Add to",
  textLabel: LISTS_COPY.itemLabel,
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
  noQuests:
    "Quick Add adds to an Active grimoire. Start a grimoire or restore one from the Library first.",
  noQuestsLink: "Go to the Library",
} as const;
