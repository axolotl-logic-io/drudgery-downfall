import { FIGHTS_COPY } from "@/copy/features/fights/fights.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";
import { NEW_GRIMOIRE_COPY } from "@/copy/features/grimoires/grimoires.ts";
import { GRIMOIRES_PAGE_COPY } from "@/copy/features/grimoires/grimoires-page.ts";
import { HEALTH_COPY } from "@/copy/features/health/health.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { SCHEDULES_COPY } from "@/copy/features/schedules/schedules.ts";
import { CADENCE_COPY } from "@/copy/features/streaks/cadence.ts";
import { formatCount } from "@/copy/shared/count.ts";
import { pageTitle } from "@/copy/shared/site.ts";
import type { HomeWidget } from "@/domain/features/home/home-pins.ts";
import type { Cadence, DayMark } from "@/domain/features/streaks/streaks.ts";

// Home, the signed-in landing page: the widgets the user pins, which are their
// health and experience (src/copy/features/health/health.ts), their Fight card
// (src/copy/features/fights/fights.ts), the passages scheduled today, the
// streaks of every recurring task across their grimoires in a grid for each
// cadence (src/copy/features/streaks/cadence.ts). Then the site panel's link to
// it.
const MARK_TEXT: Readonly<Record<DayMark, string>> = {
  done: "checked off",
  missed: "not checked off",
  pending: "not checked off yet",
  unadded: "not added yet",
  untracked: "not started yet",
};

// A passage in a Home add row's menu, by its grimoire.
function passageName(grimoire: string, passage: string): string {
  return `${grimoire} › ${passage}`;
}

// A Home widget's name and type, and what it shows, in the All widgets
// table.
interface WidgetCopy {
  readonly name: string;
  readonly type: string;
  readonly shows: string;
}

function streaksWidget(cadence: Cadence): WidgetCopy {
  const { heading, many, adverb } = CADENCE_COPY.words(cadence);
  return {
    name: heading,
    type: "Recurring tasks",
    shows: `The last seven ${many} of each ${adverb} task`,
  };
}

function addTask(cadence: Cadence): string {
  return `Add ${CADENCE_COPY.words(cadence).adverb} task`;
}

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
  activities: {
    name: "Today’s schedule",
    type: "Schedule",
    shows: "The passages scheduled for today, with their tasks",
  },
  daily: streaksWidget("daily"),
  weekly: streaksWidget("weekly"),
  monthly: streaksWidget("monthly"),
};

const HOME_COPY = {
  title: pageTitle("Home"),
  heading: "Home",
  headerLink: "Home",
  // The table's first column, which names each recurring task, for screen
  // readers.
  taskColumn: "Recurring task",
  streakColumn: "Streak",
  today: "Today",
  noSchedules: `To list a passage here, open it, select ${PASSAGES_COPY.settings}, then select ${SCHEDULES_COPY.add}.`,
  scheduleDate: (weekday: string, month: string, day: string): string =>
    `${weekday}, ${month} ${day}`,
  scheduleCount: (count: number): string => `${formatCount(count)} scheduled`,
  checkedOffCount: (checked: number, total: number): string =>
    `${formatCount(checked)} of ${formatCount(total)} checked off`,
  checkScheduledTask: (task: string): string => `Check off ${task}`,
  uncheckScheduledTask: (task: string): string => `Uncheck ${task}`,
  // A recurring task's streak unit, after its number.
  streakUnit: (streak: number, cadence: Cadence): string => {
    const { one, many } = CADENCE_COPY.words(cadence);
    if (streak === 1) {
      return one;
    }
    return many;
  },
  // A square, by its accessible name; whether it is checked says whether
  // the recurring task was checked off.
  square: (task: string, period: string): string => `${task}, ${period}`,
  // A square's period and mark, for screen readers.
  period: (period: string, mark: DayMark): string =>
    `${period}: ${MARK_TEXT[mark]}`,
  // In place of a streak table with no task: how to add one, below the
  // table, or, with no Tasks passage to add it to, how to make one first.
  noTasks: (cadence: Cadence, canAdd: boolean): string => {
    const { adverb } = CADENCE_COPY.words(cadence);
    if (canAdd) {
      return `To add a ${adverb} task, select ${addTask(cadence)} below.`;
    }
    return `To add a ${adverb} task, first add a ${PASSAGES_COPY.kinds.task} passage. Go to ${GRIMOIRES_PAGE_COPY.name}, open a grimoire or select ${NEW_GRIMOIRE_COPY.open}, then select ${GRIMOIRE_OVERVIEW_COPY.allPassages.newPassage}.`;
  },
  addTask,
  add: "Add",
  cancel: "Cancel",
  close: "Close",
  taskField: PASSAGES_COPY.task,
  passageField: "Passage",
  passageName,
  taskAdded: (text: string, grimoire: string, passage: string): string =>
    `Added “${text}” to ${passageName(grimoire, passage)}.`,
  // The pinned widgets, and the table of every widget under them.
  pinned: "Pinned widgets",
  noPins: `To show a widget here, select ${GRIMOIRE_OVERVIEW_COPY.pinAction} next to it in ${ALL_WIDGETS}.`,
  all: ALL_WIDGETS,
  widgets: WIDGETS,
  // A Fight widget's size while no fight runs.
  noFight: "No fight",
  pinFailed: "The change to Home couldn’t be saved. Try again.",
  markUnavailable:
    "That can’t be changed. Only the last seven days, weeks or months can be marked.",
} as const;

export { HOME_COPY };
