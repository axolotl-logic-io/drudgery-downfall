import { DAYS_PER_WEEK } from "@/constants/shared/time.ts";

const WEEKDAYS = [
  ["Sunday", "Sun"],
  ["Monday", "Mon"],
  ["Tuesday", "Tue"],
  ["Wednesday", "Wed"],
  ["Thursday", "Thu"],
  ["Friday", "Fri"],
  ["Saturday", "Sat"],
] as const;
const SEPARATOR = " · ";
const ADD = "Add schedule";

// A passage's schedules in its settings, and the form that adds or edits
// one.
const SCHEDULES_COPY = {
  heading: "Schedules",
  intro:
    "While a schedule runs, the header shows this passage in its color, and Home lists it for the day.",
  none: `To add a schedule, select ${ADD} below.`,
  loading: "Loading schedules…",
  loadProblem: "Schedules couldn’t be loaded. Close and try again.",
  // The names of the form that adds a schedule and of the one that edits it.
  addForm: "New schedule",
  editForm: "Edit schedule",
  start: "Start time",
  end: "End time",
  days: "Days of the week",
  color: "Header color",
  add: ADD,
  save: "Save schedule",
  saving: "Saving…",
  cancel: "Cancel",
  edit: (when: string): string => `Edit schedule ${when}`,
  remove: (when: string): string => `Remove schedule ${when}`,
  added: "Schedule added.",
  saved: "Schedule saved.",
  removed: "Schedule removed.",
  restored: "Schedule restored.",
  restoreFailed: "The schedule couldn’t be restored. Try again.",
  unavailable: "This passage is no longer available.",
  weekdays: WEEKDAYS,
  // A schedule's weekdays, in short, or every day.
  dayList: (days: readonly number[]): string => {
    if (days.length === DAYS_PER_WEEK) {
      return "Every day";
    }
    const selected = new Set(days);
    return WEEKDAYS.filter((_, index) => selected.has(index))
      .map(([, short]) => short)
      .join(", ");
  },
  clock: (hour: number, minute: string, isBeforeNoon: boolean): string => {
    if (isBeforeNoon) {
      return `${String(hour)}:${minute} AM`;
    }
    return `${String(hour)}:${minute} PM`;
  },
  hours: (start: string, end: string): string => `${start}–${end}`,
  // A schedule's hours and weekdays.
  when: (hours: string, days: string): string => `${hours}${SEPARATOR}${days}`,
  // The header colors a schedule can give.
  colors: ["Rubric", "Forest", "Ochre"],
  problems: {
    days: "Choose at least one day of the week.",
    times: "Choose an end time after the start time.",
  },
} as const;

export { SCHEDULES_COPY };
