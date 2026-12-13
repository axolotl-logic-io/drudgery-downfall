// The text of Grimoires, the New grimoire form and a grimoire's overview page.

import { pageTitle } from "@/ui/copy/site.ts";
import { formatCount } from "./count.ts";

export const QUESTS_COPY = {
  title: pageTitle("Grimoires"),
  headerLink: "Grimoires",
  heading: "Grimoires",
  needsName: "A grimoire needs a name.",
  nameTooLong: (maxLength: number): string =>
    `Use a shorter name, of at most ${formatCount(maxLength)} characters.`,
  motivationLabel: "Why do you want to complete this grimoire?",
  motivationHint: "Optional. Say what makes this grimoire matter to you.",
} as const;

export const QUEST_COPY = {
  settings: "Grimoire settings",
  closeSettings: "Close grimoire settings",
  titleLabel: "Grimoire title",
  saveTitle: "Save title",
  cancelTitle: "Cancel title edit",
  titleSaved: "Grimoire title saved.",
} as const;

// Starting a new grimoire (src/components/new-quest.tsx).
export const NEW_QUEST_COPY = {
  open: "New grimoire",
  title: "New grimoire",
  close: "Cancel the new grimoire",
  steps: "Steps",
  template: "Template",
  templateLegend: "Grimoire template",
  details: "Details",
  detailsTitle: (template: string): string => `New ${template} grimoire`,
  cancel: "Cancel",
  next: "Next",
  back: "Back",
  noLists: "No passages",
  templates: {
    starter: { name: "Starter", summary: "Three passages and three spells." },
    blank: { name: "Blank", summary: "Make your own passages." },
  },
  nameLabel: "Name",
  start: "Start grimoire",
  invalid: "Check the grimoire’s name and try again.",
  invalidTemplate: "Choose a grimoire template and try again.",
  failed: "The grimoire couldn’t be started. Try again.",
  // Why a name can't be a grimoire's, as checkQuestName finds it.
  nameProblem: (problem: "missing" | "tooLong", maxLength: number): string => {
    if (problem === "tooLong") {
      return QUESTS_COPY.nameTooLong(maxLength);
    }
    return QUESTS_COPY.needsName;
  },
} as const;

// Finding a grimoire or a spell on Grimoires (src/components/quest-finder.tsx).
export const QUEST_FINDER_COPY = {
  searchKey: "/",
  searchLabel: "Find a grimoire or spell",
  searchPlaceholder: "Find a grimoire or spell…",
  viewsLabel: "Browse grimoires",
  tasksAvailable: "Spells Available",
  allQuests: "All Grimoires",
  searchResults: "Search results",
  openTasksHeading: "Open spells",
  noOpenQuests: "No Active grimoires have open spells.",
  noOpenTasks: "No open spells.",
  justNow: "just now",
  resting: "Resting",
  // The mark on the user's own Life, which comes first whatever the sort.
  pinned: "Pinned",
  active: (when: string): string => `active ${when}`,
  restingFor: (days: number): string =>
    `no activity for ${formatCount(days)} days`,
  doneThisWeek: (count: number): string =>
    `${formatCount(count)} done this week`,
  openTasks: (count: number): string => {
    if (count === 1) {
      return "1 open spell";
    }
    return `${formatCount(count)} open spells`;
  },
  questsHeading: "Grimoires",
  tasksHeading: "Spells",
  taskCounts: (open: number, doneNow: number): string =>
    `${formatCount(open)} open · ${formatCount(doneNow)} done today`,
  noQuests: "No grimoires match.",
  noTasks: "No spells match.",
  showEarlier: (count: number): string => {
    if (count === 1) {
      return "Show 1 spell checked off earlier";
    }
    return `Show ${formatCount(count)} spells checked off earlier`;
  },
  hideEarlier: "Hide spells checked off earlier",
  openTask: "Open",
  openTaskLabel: (quest: string): string => `Open ${quest}`,
} as const;
