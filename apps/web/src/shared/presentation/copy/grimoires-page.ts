import { formatCount } from "./count.ts";
import { pageTitle } from "./site.ts";

const NAME = "Grimoires";

const GRIMOIRES_PAGE_COPY = {
  title: pageTitle(NAME),
  name: NAME,
  search: "Find a grimoire or task…",
  separator: " · ",
  shortcut: "/",
  searching: "Searching your grimoires…",
  noMatches: "No grimoires, passages or tasks match.",
  results: "Search results",
  grimoires: "Grimoires",
  passageMatches: "Passages and tasks",
  matchCount: (count: number): string => {
    if (count === 1) {
      return "1 task";
    }
    return `${formatCount(count)} tasks`;
  },
  pinned: "Pinned",
  pinCount: (count: number): string => {
    if (count === 1) {
      return "1 grimoire";
    }
    return `${formatCount(count)} grimoires`;
  },
  drag: "drag to arrange",
  emptyPins: "Pin a grimoire from All grimoires to keep it here.",
  all: "All grimoires",
  sorted: "sorted by recent activity",
  grimoire: "Grimoire",
  passageCount: (count: number): string => {
    if (count === 1) {
      return "1 passage";
    }
    return `${formatCount(count)} passages`;
  },
  taskCount: (count: number): string => {
    if (count === 1) {
      return "1 open task";
    }
    return `${formatCount(count)} open tasks`;
  },
  rowSummary: (passages: number, tasks: number, activity: string): string =>
    `${formatCount(passages)} passages · ${formatCount(tasks)} open tasks · ${activity}`,
  passages: "Passages",
  openTasks: "Open tasks",
  lastActive: "Last active",
  resting: "Resting",
  showDeleted: "Show deleted grimoires",
  hideDeleted: "Hide deleted grimoires",
  today: "today",
  lastWeek: "last week",
  open: "Open",
  openNamed: (name: string): string => `Open ${name}`,
  addTo: (name: string): string => `Add to ${name}`,
  shows: "Shows",
  showing: (names: string): string => `Shows: ${names}`,
  passageIn: (passage: string, quest: string): string =>
    `${passage} in ${quest}`,
  followsPins: "Grimoire’s pinned passages",
  noPassages: "No passages",
  taskNumber: (number: number): string => `#${formatCount(number)}`,
  failed: "The change to your grimoires could not be saved.",
} as const;

export { GRIMOIRES_PAGE_COPY };
