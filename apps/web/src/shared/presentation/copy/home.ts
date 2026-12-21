import type { HomeSection } from "@/shared/domain/home/home-pins.ts";
import type { Cadence, DayMark } from "@/shared/domain/streaks/streaks.ts";
import { CADENCE_COPY } from "@/shared/presentation/copy/cadence.ts";
import { formatCount } from "@/shared/presentation/copy/count.ts";
import { DATES_COPY } from "@/shared/presentation/copy/dates.ts";
import { FIGHTS_COPY } from "@/shared/presentation/copy/fights.ts";
import { HEALTH_COPY } from "@/shared/presentation/copy/health.ts";
import { PASSAGES_COPY } from "@/shared/presentation/copy/passages.ts";
import { pageTitle } from "@/shared/presentation/copy/site.ts";

// Home, the signed-in landing page: the sections the user pins, which are
// their health and experience (src/shared/presentation/copy/health.ts),
// their Fight card (src/shared/presentation/copy/fights.ts), the passages
// scheduled today, the streaks of every recurring task across their grimoires in a
// grid for each cadence (src/shared/presentation/copy/cadence.ts), and Coming
// Up (src/shared/presentation/copy/dates.ts). Then the site panel's link to it.
const MARK_TEXT: Readonly<Record<DayMark, string>> = {
  done: "done",
  missed: "not done",
  pending: "not done yet",
  unadded: "not added yet",
  untracked: "not started yet",
};

// A passage in a Home add row's menu, by its grimoire.
function passageName(quest: string, list: string): string {
  return `${quest} \u203a ${list}`;
}

// A Home section's name and type, and what it shows, in the All sections
// table.
interface SectionCopy {
  readonly name: string;
  readonly type: string;
  readonly shows: string;
}

function streaksSection(cadence: Cadence): SectionCopy {
  const { heading, many, adverb } = CADENCE_COPY.words(cadence);
  return {
    name: heading,
    type: "Recurring tasks",
    shows: `The last seven ${many} of each ${adverb} task`,
  };
}

const SCHEDULE_HEADING = "Today\u2019s schedule";

const SECTIONS: Readonly<Record<HomeSection, SectionCopy>> = {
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
    name: SCHEDULE_HEADING,
    type: "Schedule",
    shows: "The passages scheduled for today, with their tasks",
  },
  daily: streaksSection("daily"),
  weekly: streaksSection("weekly"),
  monthly: streaksSection("monthly"),
  "coming-up": {
    name: DATES_COPY.home.heading,
    type: "Dates",
    shows: "Dated tasks from today on",
  },
};

const HOME_COPY = {
  title: pageTitle("Home"),
  heading: "Home",
  headerLink: "Home",
  // The table's first column, which names each recurring task, for screen readers.
  taskColumn: "Recurring task",
  streakColumn: "Streak",
  today: "Today",
  scheduleHeading: SCHEDULE_HEADING,
  noSchedules: "No passages scheduled today.",
  scheduleDate: (weekday: string, month: string, day: string): string =>
    `${weekday}, ${month} ${day}`,
  scheduleCount: (count: number): string => {
    if (count === 1) {
      return "1 scheduled";
    }
    return `${formatCount(count)} scheduled`;
  },
  checkedOffCount: (checked: number, total: number): string =>
    `${String(checked)} of ${String(total)} checked off`,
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
  taskField: PASSAGES_COPY.task,
  passageField: "Passage",
  passageName,
  taskAdded: (text: string, quest: string, list: string): string =>
    `Added \u201c${text}\u201d to ${passageName(quest, list)}.`,
  // The pinned sections, and the table of every section under them.
  pinned: "Pinned",
  sectionCount: (count: number): string => {
    if (count === 1) {
      return "1 section";
    }
    return `${formatCount(count)} sections`;
  },
  separator: " \u00b7 ",
  drag: "drag to arrange",
  noPins: "Pin a section from All sections to show it here.",
  all: "All sections",
  sections: SECTIONS,
  // A Fight section's size while no fight runs.
  noFight: "No fight",
  pinFailed: "The Home change could not be saved.",
  markUnavailable:
    "That can\u2019t be changed. Only the last seven days, weeks or months can be marked.",
} as const;

export { HOME_COPY };
