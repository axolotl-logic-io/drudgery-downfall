import type { Cadence, DayMark } from "@/shared/domain/streaks/streaks.ts";
import { CADENCE_COPY } from "@/shared/presentation/copy/cadence.ts";
import { pageTitle } from "@/shared/presentation/copy/site.ts";

// Home, the signed-in landing page: the user's health and experience
// (src/shared/presentation/copy/health.ts), then the streaks of every recurring task
// across their grimoires, in a grid for each cadence (src/shared/presentation/copy/cadence.ts),
// and the site panel's link to it.
const MARK_TEXT: Readonly<Record<DayMark, string>> = {
  done: "done",
  missed: "not done",
  pending: "not done yet",
  unadded: "not added yet",
  untracked: "not started yet",
};

// A passage in a Home add row's menu, by its grimoire.
function passageName(quest: string, list: string): string {
  return `${quest} › ${list}`;
}

const HOME_COPY = {
  title: pageTitle("Home"),
  heading: "Home",
  headerLink: "Home",
  // The table's first column, which names each recurring task, for screen readers.
  taskColumn: "Recurring task",
  streakColumn: "Streak",
  today: "Today",
  // A recurring task's streak unit, after its number.
  streakUnit: (streak: number, cadence: Cadence): string => {
    const { one, many } = CADENCE_COPY.words(cadence);
    if (streak === 1) {
      return one;
    }
    return many;
  },
  // A square, by its accessible name; whether it is checked says whether
  // the recurring task was done.
  square: (task: string, period: string): string => `${task}, ${period}`,
  // A square's period and mark, for screen readers.
  period: (period: string, mark: DayMark): string =>
    `${period}: ${MARK_TEXT[mark]}`,
  noTasks: (cadence: Cadence): string =>
    `No ${CADENCE_COPY.words(cadence).adverb} tasks yet.`,
  addTask: (cadence: Cadence): string =>
    `Add ${CADENCE_COPY.words(cadence).adverb} task`,
  add: "Add",
  cancel: "Cancel",
  close: "Close",
  taskField: "Task",
  passageField: "Passage",
  passageName,
  taskAdded: (text: string, quest: string, list: string): string =>
    `Added “${text}” to ${passageName(quest, list)}.`,
  markUnavailable:
    "That can’t be changed. Only the last seven days, weeks or months can be marked.",
} as const;

export { HOME_COPY };
