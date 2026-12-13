import type { Cadence, DayMark } from "@/streaks/streaks.ts";
import { CADENCE_COPY } from "@/ui/copy/cadence.ts";
import { pageTitle } from "@/ui/copy/site.ts";

// Home, the signed-in landing page: the user's health and experience
// (src/ui/copy/health.ts), then the streaks of every enchantment
// across their grimoires, in a grid for each cadence (src/ui/copy/cadence.ts),
// and the site panel's link to it.
const MARK_TEXT: Readonly<Record<DayMark, string>> = {
  done: "done",
  missed: "not done",
  pending: "not done yet",
  unadded: "not added yet",
  untracked: "not started yet",
};

// A passage in a Home add row's menu, by its grimoire.
function listName(quest: string, list: string): string {
  return `${quest} › ${list}`;
}

const HOME_COPY = {
  title: pageTitle("Home"),
  heading: "Home",
  headerLink: "Home",
  // The table's first column, which names each enchantment, for screen readers.
  taskColumn: "Enchantment",
  streakColumn: "Streak",
  today: "Today",
  // An enchantment's streak unit, after its number.
  streakUnit: (streak: number, cadence: Cadence): string => {
    const { one, many } = CADENCE_COPY.words(cadence);
    if (streak === 1) {
      return one;
    }
    return many;
  },
  // A square, by its accessible name; whether it is checked says whether
  // the enchantment was done.
  square: (task: string, period: string): string => `${task}, ${period}`,
  // A square's period and mark, for screen readers.
  period: (period: string, mark: DayMark): string =>
    `${period}: ${MARK_TEXT[mark]}`,
  noTasks: (cadence: Cadence): string =>
    `No ${CADENCE_COPY.words(cadence).adverb} enchantments yet.`,
  addTask: (cadence: Cadence): string =>
    `Add ${CADENCE_COPY.words(cadence).adverb} enchantment`,
  add: "Add",
  cancel: "Cancel",
  close: "Close",
  taskField: "Enchantment",
  listField: "Passage",
  listName,
  taskAdded: (text: string, quest: string, list: string): string =>
    `Added “${text}” to ${listName(quest, list)}.`,
  markUnavailable:
    "That can’t be changed. Only the last seven days, weeks or months can be marked.",
} as const;

export { HOME_COPY };
