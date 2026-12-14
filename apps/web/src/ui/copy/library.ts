import { formatCount } from "./count.ts";
import { pageTitle } from "./site.ts";

const NAME = "Library";

const LIBRARY_COPY = {
  title: pageTitle(NAME),
  name: NAME,
  search: "Find a grimoire or spell…",
  separator: " · ",
  shortcut: "/",
  searching: "Searching the Library…",
  noMatches: "No grimoires, passages or spells match.",
  results: "Search results",
  grimoires: "Grimoires",
  passageMatches: "Passages and spells",
  spellCount: (count: number): string => {
    if (count === 1) {
      return "1 spell";
    }
    return `${formatCount(count)} spells`;
  },
  summary: (grimoires: number, spells: number): string =>
    `${formatCount(grimoires)} grimoires open to you · ${formatCount(spells)} spells`,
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
  rowSummary: (lists: number, tasks: number, activity: string): string =>
    `${formatCount(lists)} passages · ${formatCount(tasks)} open tasks · ${activity}`,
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
  followsPins: "Grimoire’s pinned passages",
  noPassages: "No passages",
  taskNumber: (number: number): string => `#${formatCount(number)}`,
  failed: "The Library change could not be saved.",
} as const;

export { LIBRARY_COPY };
