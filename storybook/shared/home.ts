import {
  type HomeSample,
  sampleHomeGoal,
  sampleHomePart,
  sampleHomeTask,
  sampleRecord,
} from "#tests/shared/home-test-kit.ts";
import { samplePassage } from "#tests/shared/passage-test-kit.ts";
import type { GoalSummary } from "@/domain/features/home/goal-summary.ts";
import type { InboxItem, InboxTask } from "@/domain/features/inbox/inbox-item.ts";
import { PASSAGE_ID } from "@/domain/features/passages/passage.ts";
import { TASK_ID } from "@/domain/features/passages/task.ts";
import type { GoalConsistency } from "@/domain/features/streaks/consistency.ts";
import type { HabitGoal } from "@/domain/features/streaks/habit-goal.ts";
import { goalSummaries } from "@/rules/features/home/goal-summaries.ts";
import { habitGoals } from "@/rules/features/home/home-items.ts";
import { inboxItems } from "@/rules/features/inbox/inbox.ts";
import { goalsConsistency } from "@/rules/features/streaks/consistency.ts";
import { HABITS, LIFE_HABITS, LIFE_ID, TALLIES, TASKS, THESIS_ID, TODAY } from "./passages.ts";

const THIS_WEEK = new Date("2026-04-09T12:00:00Z");
const WEEKS_SHOWN = 26;

const LIFE_TASKS = samplePassage({
  id: PASSAGE_ID.parse("00000000-0000-4000-8000-000000000815"),
  name: null,
});

const DRAFT_ID = TASK_ID.parse("00000000-0000-4000-8000-000000000831");
const NOTE_ID = TASK_ID.parse("00000000-0000-4000-8000-000000000832");
const BACKUP_ID = TASK_ID.parse("00000000-0000-4000-8000-000000000833");
const PAGES_ID = TASK_ID.parse("00000000-0000-4000-8000-000000000834");
const LIBRARIAN_ID = TASK_ID.parse("00000000-0000-4000-8000-000000000835");
const FIGURES_ID = TASK_ID.parse("00000000-0000-4000-8000-000000000836");
const WALK_ID = TASK_ID.parse("00000000-0000-4000-8000-000000000837");
const PIANO_ID = TASK_ID.parse("00000000-0000-4000-8000-000000000838");
const PASSPORT_ID = TASK_ID.parse("00000000-0000-4000-8000-000000000839");
const CHAPTER_ID = PASSAGE_ID.parse("00000000-0000-4000-8000-000000000816");
const SOURCES_ID = PASSAGE_ID.parse("00000000-0000-4000-8000-000000000817");

/** Half a year with the same days each week, from Monday, and then the latest week. */
function weeks(usual: string, latest: string): string {
  return `${usual.repeat(WEEKS_SHOWN)}${latest}`;
}

// Today is a Sunday, so each week below ends today.
const HOME: HomeSample = {
  goals: [
    sampleHomeGoal({
      id: THESIS_ID,
      name: "Thesis",
      motivation: "I want to finish what I started, and teach what I learned.",
      today: TODAY,
    }),
    sampleHomeGoal({
      id: LIFE_ID,
      name: "Life",
      motivation: "I feel better in a week with walks and music in it.",
      today: TODAY,
    }),
  ],
  tasks: [
    sampleHomeTask({
      goalId: THESIS_ID,
      id: DRAFT_ID,
      text: "Draft 300 words",
      taskNumber: 1,
      passage: HABITS,
      aimTimes: 2,
    }),
    sampleHomeTask({
      goalId: THESIS_ID,
      id: NOTE_ID,
      text: "Send a progress note to my adviser",
      taskNumber: 2,
      passage: HABITS,
      days: [5, 7],
      cadence: "weekly",
    }),
    sampleHomeTask({
      goalId: THESIS_ID,
      id: BACKUP_ID,
      text: "Back up my Zotero library",
      taskNumber: 3,
      passage: HABITS,
      cadence: "monthly",
    }),
    sampleHomeTask({
      goalId: THESIS_ID,
      id: LIBRARIAN_ID,
      text: "Email the librarian about the missing volume",
      taskNumber: 4,
      passage: TASKS,
    }),
    sampleHomeTask({
      goalId: THESIS_ID,
      id: FIGURES_ID,
      text: "Print the figures",
      taskNumber: 5,
      passage: TASKS,
      days: [3],
      checkedOff: true,
      checkedOffOn: "2026-04-08",
    }),
    sampleHomeTask({
      goalId: THESIS_ID,
      id: PAGES_ID,
      text: "Pages read",
      passage: TALLIES,
      days: [2, 7],
    }),
    sampleHomeTask({
      goalId: LIFE_ID,
      id: WALK_ID,
      text: "Morning walk",
      taskNumber: 1,
      passage: LIFE_HABITS,
      days: [1, 3, 5, 6, 7],
      aimTimes: 4,
      cadence: "weekly",
    }),
    sampleHomeTask({
      goalId: LIFE_ID,
      id: PIANO_ID,
      text: "Practice piano",
      taskNumber: 2,
      passage: LIFE_HABITS,
      createdAt: THIS_WEEK,
    }),
    sampleHomeTask({
      goalId: LIFE_ID,
      id: PASSPORT_ID,
      text: "Renew my passport",
      taskNumber: 3,
      passage: LIFE_TASKS,
    }),
  ],
  parts: [
    sampleHomePart({
      goalId: THESIS_ID,
      id: CHAPTER_ID,
      name: "Chapter Two",
      type: "essay",
      days: [1, 4, 7],
    }),
    sampleHomePart({
      goalId: THESIS_ID,
      id: SOURCES_ID,
      name: "Botanical Sources",
      type: "zotero-collection",
      days: [6, 7],
    }),
  ],
  records: [
    sampleRecord(DRAFT_ID, weeks("x2x1..x", "xx3.2x1")),
    sampleRecord(NOTE_ID, weeks("....x..", "....x..")),
    sampleRecord(BACKUP_ID, `x${".".repeat(29)}x${".".repeat(27)}x${".".repeat(9)}`),
    sampleRecord(PAGES_ID, weeks(".x.....", ".x.x..."), "148"),
    sampleRecord(WALK_ID, weeks("x.x.xx.", "x.2.xx.")),
    sampleRecord(PIANO_ID, "xx."),
    sampleRecord(CHAPTER_ID, weeks("x..x...", "x..x..."), "4210"),
    sampleRecord(SOURCES_ID, weeks(".....x.", ".....x."), "17"),
  ],
  snoozes: [],
  usualPlaces: [],
};

const AWAKE_COUNT = 4;

const HABIT_GOALS: readonly HabitGoal[] = habitGoals(HOME);
const CONSISTENCY: readonly GoalConsistency[] = goalsConsistency(HOME);
const GOAL_SUMMARIES: readonly GoalSummary[] = goalSummaries(HOME);
const INBOX_ITEMS: readonly InboxItem[] = inboxItems(HOME);
const SNOOZED_ITEMS: readonly InboxItem[] = INBOX_ITEMS.map((item) => ({
  ...item,
  snoozed: true,
}));
const PARTLY_SNOOZED_ITEMS: readonly InboxItem[] = INBOX_ITEMS.map((item, index) => ({
  ...item,
  snoozed: index >= AWAKE_COUNT,
}));

/** The habits and tasks in the Inbox, for the parts of the site that show no other item. */
const INBOX_TASKS: readonly InboxTask[] = INBOX_ITEMS.flatMap((item) =>
  item.kind === "habit" || item.kind === "task" ? [item] : [],
);

export {
  CONSISTENCY,
  GOAL_SUMMARIES,
  HABIT_GOALS,
  INBOX_ITEMS,
  INBOX_TASKS,
  PARTLY_SNOOZED_ITEMS,
  SNOOZED_ITEMS,
};
