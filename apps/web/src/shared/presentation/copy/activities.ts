import { formatCount } from "./count.ts";

const WEEKDAYS = [
  ["Sunday", "Sun"],
  ["Monday", "Mon"],
  ["Tuesday", "Tue"],
  ["Wednesday", "Wed"],
  ["Thursday", "Thu"],
  ["Friday", "Fri"],
  ["Saturday", "Sat"],
] as const;
const DAYS_PER_WEEK = 7;
const SEPARATOR = " · ";

// A Schedule passage's activities and the dialog that adds or edits one.
const ACTIVITIES_COPY = {
  // Under a Schedule passage's search box.
  hint: "Type to find an activity. Add or Enter chooses the hours of a new one.",
  matches: (count: number, text: string): string => {
    const adds = `Add or Enter chooses hours for “${text}”.`;
    if (count === 0) {
      return adds;
    }
    if (count === 1) {
      return `1 match. ${adds}`;
    }
    return `${formatCount(count)} matches. ${adds}`;
  },
  addTitle: (passage: string): string => `Add activity to ${passage}`,
  editTitle: "Edit activity",
  name: "Activity name",
  start: "Start time",
  end: "End time",
  endHint: "Choose 12:00 AM to end at midnight.",
  days: "Days of the week",
  linkedWork: "Linked work",
  wholePassages: "Whole task passages",
  individualTasks: "Individual tasks",
  linkIntro:
    "Link tasks, or every task in a task passage. Home lists them under this activity on its days.",
  loadingChoices: "Loading task passages…",
  choicesProblem: "Task passages couldn’t be loaded. Close and try again.",
  add: "Add activity",
  adding: "Adding…",
  save: "Save activity",
  saving: "Saving…",
  cancel: "Cancel",
  close: "Close",
  added: (name: string): string => `Added ${name}.`,
  noActivePassages: "No task passages in your Active grimoires.",
  noActiveTasks: "No tasks in your Active grimoires.",
  separator: SEPARATOR,
  source: (grimoire: string, passage: string): string =>
    `${grimoire} › ${passage}`,
  weekdays: WEEKDAYS,
  // An activity's weekdays, in short, or every day.
  dayList: (days: readonly number[]): string => {
    if (days.length === DAYS_PER_WEEK) {
      return "Every day";
    }
    const selected = new Set(days);
    return WEEKDAYS.filter((_, index) => selected.has(index))
      .map(([, short]) => short)
      .join(", ");
  },
  clock: (hour: number, minute: string, morning: boolean): string => {
    if (morning) {
      return `${String(hour)}:${minute} AM`;
    }
    return `${String(hour)}:${minute} PM`;
  },
  hours: (start: string, end: string): string => `${start}–${end}`,
  // Under an activity's name in its passage: its hours and weekdays.
  when: (hours: string, days: string): string => `${hours}${SEPARATOR}${days}`,
  // The header color an activity gives while it takes place.
  colors: ["Rubric", "Forest", "Ochre"],
  color: (name: string): string => `${name} header`,
  problems: {
    days: "Choose at least one day of the week.",
    times:
      "Choose an end time after the start time. To end at midnight, choose 12:00 AM.",
    links:
      "Some linked tasks are no longer available. Check the linked work, then try again.",
  },
} as const;

export { ACTIVITIES_COPY };
