import type { DateDistance } from "@/shared/domain/passages/dates.ts";
import { formatCount } from "./count.ts";
import { PASSAGES_COPY } from "./passages.ts";

// The parts of a dated task's day in words.
interface DayParts {
  readonly weekday: string;
  readonly day: string;
  readonly month: string;
  readonly year: string;
}

function counted(count: number, one: string, many: string): string {
  if (count === 1) {
    return `1 ${one}`;
  }
  return `${formatCount(count)} ${many}`;
}

// How far off a dated task is, alone: "Today", "in 3 days", "12 days ago".
function countdown(distance: DateDistance): string {
  switch (distance.kind) {
    case "today":
      return "Today";
    case "past":
      return `${counted(distance.days, "day", "days")} ago`;
    case "days":
      return `in ${counted(distance.days, "day", "days")}`;
    case "weeks":
      return `in ${counted(distance.weeks, "week", "weeks")}`;
    case "months":
      return `in ${counted(distance.months, "month", "months")}`;
    default: {
      const exhaustive: never = distance;
      return exhaustive;
    }
  }
}

// A Dates passage's entries (src/shared/domain/passages/dates.ts): each a calendar leaf, its
// text and when it is; the Past fold; the dialog that adds a dated task or
// changes its day; and Home's Coming Up.
const DATES_COPY = {
  // A dated task's day in full: "Thursday 3 December 2026".
  dayName: ({ weekday, day, month, year }: DayParts): string =>
    `${weekday} ${day} ${month} ${year}`,
  // A day in a status, without its year in the current year: "Thursday 3
  // December".
  dayInStatus: (
    { weekday, day, month, year }: DayParts,
    thisYear: boolean,
  ): string => {
    if (thisYear) {
      return `${weekday} ${day} ${month}`;
    }
    return `${weekday} ${day} ${month} ${year}`;
  },
  countdown,
  // Under a dated task's text on its passage: its weekday this week and the next,
  // its year when it isn't this one, and how far off it is.
  when: (
    distance: DateDistance,
    { weekday, year }: Pick<DayParts, "weekday" | "year">,
    thisYear: boolean,
  ): string => {
    const parts: string[] = [];
    if (!thisYear && distance.kind !== "today") {
      parts.push(year);
    }
    if (distance.kind === "days") {
      parts.push(weekday);
    }
    parts.push(countdown(distance));
    return parts.join(" · ");
  },
  // The fold at the top of a passage that holds its past dated tasks and their
  // count.
  past: "Past",
  pastCount: (count: number): string => `Past · ${formatCount(count)}`,
  // A dated task's leaf on its passage, which opens Edit task.
  changeDay: (
    text: string,
    day: {
      readonly month: string;
      readonly dayOfMonth: string;
      readonly name: string;
    },
  ): string =>
    `Change date of ${text}, ${day.month} ${day.dayOfMonth} (${day.name})`,
  // The status once a dated task is added or changed.
  added: (text: string, day: string): string => `Added “${text}” for ${day}.`,
  changed: (text: string, day: string): string => `Saved “${text}” for ${day}.`,
  // The dialog that adds a dated task, or changes one's day, and its calendar.
  dialog: {
    addTitle: (list: string): string => `Add task to ${list}`,
    changeTitle: PASSAGES_COPY.editTask,
    close: "Close",
    text: "Text",
    date: "Date",
    previousMonth: "Previous month",
    nextMonth: "Next month",
    keys: "Arrow keys move a day or a week, Page Up and Page Down a month.",
    add: PASSAGES_COPY.addTask,
    save: "Save",
    adding: "Adding task…",
    saving: "Saving the task…",
    cancel: "Cancel",
    already: (text: string, day: string): string =>
      `“${text}” is already in the passage on ${day}.`,
  },
  // Quick Add's second step, for a Dates passage.
  quickAdd: {
    step: "Date",
    back: "Back",
  },
  // Home's dated tasks of today or later, across the Active grimoires.
  home: {
    heading: "Coming Up",
    // Under a dated task's text, before its grimoire's name: "in 3 days · ".
    before: (away: string): string => `${away} · `,
    row: (text: string, day: string, quest: string): string =>
      `${text}, ${day}, ${quest}`,
    empty:
      "Nothing coming up. Add a task to a Dates passage in Life or another Active grimoire.",
    // The add row below the dated tasks and its status after saving.
    addDate: PASSAGES_COPY.addTask,
    field: PASSAGES_COPY.task,
    hint: "Add or Enter chooses its day. Esc to close.",
    added: (text: string, list: string, day: string): string =>
      `Added “${text}” to ${list} for ${day}.`,
  },
} as const;

export type { DayParts };
export { DATES_COPY };
