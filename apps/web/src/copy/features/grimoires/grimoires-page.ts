import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";
import { NEW_GRIMOIRE_COPY } from "@/copy/features/grimoires/grimoires.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { formatCount } from "@/copy/shared/count.ts";
import { pageTitle } from "@/copy/shared/site.ts";

const NAME = "Grimoires";
const ALL = "All grimoires";
const OPEN = "Open";
const SHOWS = "Shows";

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
  loading: "Loading your grimoires…",
  noMatches: "No grimoires, passages or tasks match.",
  results: "Search results",
  grimoires: "Grimoires",
  passageMatches: "Passages and tasks",
  matchCount: PASSAGES_COPY.itemCount,
  pinned: "Pinned grimoires",
  pinCount: (count: number): string => {
    if (count === 1) {
      return "1 grimoire";
    }
    return `${formatCount(count)} grimoires`;
  },
  emptyPins: `To show a grimoire here, select ${GRIMOIRE_OVERVIEW_COPY.pinAction} next to it in ${ALL}.`,
  all: ALL,
  // In place of the table while there is no grimoire.
  none: `To add a grimoire, select ${NEW_GRIMOIRE_COPY.open} below.`,
  passageCount,
  taskCount,
  // What a grimoire's row in All grimoires shows under its name.
  contents: (passages: number, tasks: number, activity: string): string =>
    `${passageCount(passages)} · ${taskCount(tasks)} · ${activity}`,
  resting: "Resting",
  showDeleted: "Show deleted grimoires",
  hideDeleted: "Hide deleted grimoires",
  today: "today",
  lastWeek: "last week",
  open: OPEN,
  openNamed: (name: string): string => `Open ${name}`,
  addTo: (name: string): string => `Add to ${name}`,
  shows: SHOWS,
  showing: (names: string): string => `Shows: ${names}`,
  passageIn: (passage: string, quest: string): string =>
    `${passage} in ${quest}`,
  followsPins: "Grimoire’s pinned passages",
  noPassages: "No passages",
  // In a pinned grimoire's card that shows no passage: how to make one,
  // or, when it has some, how to show them.
  noPassagesHere: `To add a passage, select ${OPEN}, then select ${GRIMOIRE_OVERVIEW_COPY.allPassages.newPassage}.`,
  noneShown: `To show a passage here, select it in ${SHOWS} above.`,
  taskNumber: (number: number): string => `#${formatCount(number)}`,
  failed: "The change to your grimoires could not be saved.",
} as const;

export { GRIMOIRES_PAGE_COPY };
