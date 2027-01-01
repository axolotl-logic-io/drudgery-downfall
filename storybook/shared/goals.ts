import { NODES } from "#storybook/shared/essays.ts";
import {
  CHAPTER_TWO,
  DONE_TASK,
  HABIT,
  HABITS,
  LIFE,
  LIFE_TASKS,
  SOURCES,
  TALLIES,
  TALLY,
  TALLY_TASK,
  TASK,
  TASKS,
  THESIS,
  TODAY,
} from "#storybook/shared/passages.ts";
import { ZOTERO_LIST } from "#storybook/shared/zotero.ts";
import { sampleTask } from "#tests/shared/passage-test-kit.ts";
import type { Goal } from "@/domain/features/goals/goal.ts";
import type { GoalListEntry } from "@/domain/features/goals/goal-list.ts";
import type { GoalSearch } from "@/domain/features/goals/goal-search.ts";
import type { PendingGoal } from "@/domain/features/goals/membership.ts";
import { TASK_ID } from "@/domain/features/passages/task.ts";
import type { TallyGoal } from "@/domain/features/tallies/tally.ts";
import { GOAL_ID } from "@/domain/shared/ids.ts";
import { outlineSummary } from "@/shared/features/essays/outline.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import type { GoalFolio, GoalsBrowsing } from "@/shared/features/goals/goals-view.ts";
import type { PassageSummary } from "@/shared/features/passages/passage-summary.ts";

const SEMINAR_ID = GOAL_ID.parse("00000000-0000-4000-8000-000000000703");
const ARCHIVE_ID = GOAL_ID.parse("00000000-0000-4000-8000-000000000704");
const PIANO_ID = GOAL_ID.parse("00000000-0000-4000-8000-000000000705");

const LIFE_ENTRY: GoalListEntry = {
  goal: {
    id: LIFE.id,
    name: "Life",
    motivation: "I feel better in a week with walks and music in it.",
    createdAt: new Date("2026-03-01T12:00:00Z"),
    status: "active",
    sharing: { kind: "private" },
  },
  lastActive: new Date("2026-12-19T08:00:00Z"),
  openTasks: 1,
  habitCount: 2,
  activity: "Today",
  resting: false,
};

const THESIS_ENTRY: GoalListEntry = {
  goal: {
    id: THESIS.id,
    name: "Thesis",
    motivation: "I want to finish what I started, and teach what I learned.",
    createdAt: new Date("2026-03-01T12:00:00Z"),
    status: "active",
    sharing: { kind: "shared" },
  },
  lastActive: new Date("2026-12-18T19:00:00Z"),
  openTasks: 2,
  habitCount: 4,
  activity: "Yesterday",
  resting: false,
};

const GOAL_ENTRIES: readonly GoalListEntry[] = [
  LIFE_ENTRY,
  THESIS_ENTRY,
  {
    goal: {
      id: SEMINAR_ID,
      name: "Autumn Seminar",
      createdAt: new Date("2025-11-01T12:00:00Z"),
      status: "active",
      sharing: { kind: "joined", owner: "Ada Lovelace" },
    },
    lastActive: new Date("2026-09-14T12:00:00Z"),
    openTasks: 0,
    habitCount: 3,
    activity: "3 months ago",
    resting: true,
  },
  {
    goal: {
      id: PIANO_ID,
      name: "Learn Piano",
      motivation: "Play for my friends.",
      createdAt: new Date("2025-10-01T12:00:00Z"),
      status: "postponed",
      sharing: { kind: "private" },
    },
    lastActive: new Date("2026-09-10T12:00:00Z"),
    openTasks: 2,
    habitCount: 1,
    activity: "3 months ago",
    resting: true,
  },
  {
    goal: {
      id: ARCHIVE_ID,
      name: "Old Drafts",
      createdAt: new Date("2025-06-01T12:00:00Z"),
      status: "deleted",
      sharing: { kind: "private" },
    },
    lastActive: new Date("2026-05-10T12:00:00Z"),
    openTasks: 0,
    habitCount: 1,
    activity: "7 months ago",
    resting: true,
  },
];

const THESIS_GOAL: Goal = THESIS_ENTRY.goal;

const THESIS_PASSAGES: readonly PassageSummary[] = [
  {
    passage: TASKS,
    content: { kind: "list", contents: [TASK, DONE_TASK] },
    href: goalPath(THESIS.id, TASKS.id),
  },
  {
    passage: HABITS,
    content: { kind: "list", contents: [HABIT] },
    href: goalPath(THESIS.id, HABITS.id),
  },
  {
    passage: TALLIES,
    content: { kind: "list", contents: [TALLY_TASK] },
    href: goalPath(THESIS.id, TALLIES.id),
  },
  {
    passage: CHAPTER_TWO,
    content: { kind: "essay", essay: outlineSummary(NODES) },
    href: goalPath(THESIS.id, CHAPTER_TWO.id),
  },
  {
    passage: SOURCES,
    content: { kind: "zotero", references: ZOTERO_LIST.references },
    href: goalPath(THESIS.id, SOURCES.id),
  },
];

const THESIS_TALLIES: TallyGoal = { tallies: [TALLY], today: TODAY };

const FOLIOS: readonly GoalFolio[] = [
  {
    id: LIFE.id,
    passages: [
      {
        passage: LIFE_TASKS,
        content: {
          kind: "list",
          contents: [
            sampleTask({
              id: TASK_ID.parse("00000000-0000-4000-8000-000000000723"),
              text: "Renew library card",
              taskNumber: 1,
            }),
          ],
        },
        href: goalPath(LIFE.id, LIFE_TASKS.id),
      },
    ],
    defaultPassages: [LIFE_TASKS.id],
    tallies: undefined,
  },
  {
    id: THESIS.id,
    passages: THESIS_PASSAGES,
    defaultPassages: [TASKS.id, HABITS.id],
    tallies: THESIS_TALLIES,
  },
];

const BROWSING: GoalsBrowsing = {
  entries: GOAL_ENTRIES,
  folios: FOLIOS,
  pins: [
    { id: LIFE.id, row: 0, shownPassageIds: null },
    { id: THESIS.id, row: 0, shownPassageIds: null },
  ],
};

/** What a search for "argument" finds. */
const FOUND: GoalSearch = {
  goals: [],
  passages: [
    {
      goal: THESIS_GOAL,
      passage: TASKS,
      matches: [TASK.id],
      contents: [TASK, DONE_TASK],
      tallies: undefined,
      moveGoals: [],
    },
  ],
};

const INVITATIONS: readonly PendingGoal[] = [
  {
    goalId: GOAL_ID.parse("00000000-0000-4000-8000-000000000581"),
    name: "Autumn Colloquium",
    invitedBy: "Ada Lovelace",
  },
];

export { BROWSING, FOUND, GOAL_ENTRIES, INVITATIONS, THESIS_GOAL, THESIS_PASSAGES, THESIS_TALLIES };
