import { formatCount } from "./count.ts";
import { pageTitle } from "./site.ts";

const NAME = "Grimoires";

function passageCount(count: number): string {
  if (count === 1) {
    return "1 passage";
  }
  return `${formatCount(count)} passages`;
}

function taskCount(count: number): string {
  if (count === 1) {
    return "1 open task";
  }
  return `${formatCount(count)} open tasks`;
}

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
  pinned: "Pinned Grimoires",
  pinCount: (count: number): string => {
    if (count === 1) {
      return "1 grimoire";
    }
    return `${formatCount(count)} grimoires`;
  },
  drag: "drag to arrange",
  emptyPins: "Pin a grimoire from All grimoires to show it here.",
  all: "All grimoires",
  sorted: "sorted by recent activity",
  passageCount,
  taskCount,
  // What a grimoire's row in All grimoires shows under its name.
  contents: (passages: number, tasks: number): string =>
    `${passageCount(passages)} · ${taskCount(tasks)}`,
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
