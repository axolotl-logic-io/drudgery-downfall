import { FIGHTS_COPY } from "@/copy/features/fights/fights.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";
import { NEW_GRIMOIRE_COPY } from "@/copy/features/grimoires/grimoires.ts";
import { GRIMOIRES_PAGE_COPY } from "@/copy/features/grimoires/grimoires-page.ts";
import { HEALTH_COPY } from "@/copy/features/health/health.ts";
import { INBOX_COPY } from "@/copy/features/inbox/inbox.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { CADENCE_COPY } from "@/copy/features/streaks/cadence.ts";
import { formatQuantity } from "@/copy/shared/count.ts";
import { pageTitle } from "@/copy/shared/site.ts";
import type { HomeWidget } from "@/domain/features/home/home-pins.ts";
import type { Cadence, DayMark } from "@/domain/features/streaks/streaks.ts";

const MARK_TEXT: Readonly<Record<DayMark, string>> = {
  done: "checked off",
  missed: "not checked off",
  pending: "not checked off yet",
  unadded: "not repeating yet",
  untracked: "not started yet",
};

function passageName(grimoire: string, passage: string): string {
  return `${grimoire} › ${passage}`;
}

interface WidgetCopy {
  readonly name: string;
  readonly type: string;
  readonly shows: string;
}

const ADD_TASK = "Add recurring task";
const REPEATING_TASK = "a task that repeats daily, weekly or monthly";

const ALL_WIDGETS = "All widgets";

const WIDGETS: Readonly<Record<HomeWidget, WidgetCopy>> = {
  vitals: {
    name: HEALTH_COPY.heading,
    type: "Vitals",
    shows: "Your health, and your circle of experience",
  },
  fight: {
    name: FIGHTS_COPY.heading,
    type: "Fight",
    shows: "Your Badlands fight, or how the last one ended",
  },
  recurring: {
    name: "Recurring tasks",
    type: "Streaks",
    shows: "The last seven days, weeks or months of each recurring task",
  },
  inbox: {
    name: INBOX_COPY.heading,
    type: "Tasks",
    shows: "Your tasks that aren’t checked off yet, recurring ones first",
  },
};

const HOME_COPY = {
  title: pageTitle("Home"),
  heading: "Home",
  headerLink: "Home",
  streakColumn: "Streak",
  today: "Today",
  taskCount: (count: number): string => formatQuantity(count, "task", "tasks"),
  streakUnit: (streak: number, cadence: Cadence): string => {
    const { one, many } = CADENCE_COPY.words(cadence);
    if (streak === 1) {
      return one;
    }
    return many;
  },
  square: (task: string, period: string): string => `${task}, ${period}`,
  unaddedSquare: (task: string, period: string): string =>
    `${task}, ${period}, ${MARK_TEXT.unadded}`,
  period: (period: string, mark: DayMark): string =>
    `${period}: ${MARK_TEXT[mark]}`,
  noTasks: (canAdd: boolean): string => {
    if (canAdd) {
      return `To add ${REPEATING_TASK}, select ${ADD_TASK} below.`;
    }
    return `To add ${REPEATING_TASK}, first add a ${PASSAGES_COPY.kinds.task} passage. Go to ${GRIMOIRES_PAGE_COPY.name}, open a grimoire or select ${NEW_GRIMOIRE_COPY.open}, then select ${GRIMOIRE_OVERVIEW_COPY.allPassages.newPassage}.`;
  },
  addTask: ADD_TASK,
  add: "Add",
  cancel: "Cancel",
  close: "Close",
  taskField: PASSAGES_COPY.task,
  passageField: "Passage",
  passageName,
  taskAdded: (text: string, grimoire: string, passage: string): string =>
    `Added “${text}” to ${passageName(grimoire, passage)}.`,
  pinned: "Pinned widgets",
  noPins: `To show a widget here, select ${GRIMOIRE_OVERVIEW_COPY.pinAction} next to it in ${ALL_WIDGETS}.`,
  canPin: (widget: HomeWidget): string =>
    `You can pin the ${WIDGETS[widget].name} widget on Home.`,
  all: ALL_WIDGETS,
  widgets: WIDGETS,
  noFight: "No fight",
  pinFailed: "The change to Home couldn’t be saved. Try again.",
  markFailed: "The checkmark couldn’t be saved. Try again.",
  markUnavailable:
    "That can’t be changed. Only the last seven days, weeks or months can be marked.",
} as const;

export { HOME_COPY };
