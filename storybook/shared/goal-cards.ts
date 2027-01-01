import { THESIS_GOAL } from "#storybook/shared/goals.ts";
import { HOME } from "#storybook/shared/home.ts";
import { HABITS, LIFE, TODAY } from "#storybook/shared/passages.ts";
import { sampleHomeGoal, sampleHomeTask, sampleRecord } from "#tests/shared/home-test-kit.ts";
import type { Goal } from "@/domain/features/goals/goal.ts";
import { TASK_ID } from "@/domain/features/passages/task.ts";
import { GOAL_ID } from "@/domain/shared/ids.ts";
import { goalSuggestions } from "@/rules/features/goals/goal-suggestions.ts";

const SEMINAR_ID = GOAL_ID.parse("00000000-0000-4000-8000-000000000703");
const ARCHIVE_ID = GOAL_ID.parse("00000000-0000-4000-8000-000000000704");
const PIANO_ID = GOAL_ID.parse("00000000-0000-4000-8000-000000000705");
const GARDEN_ID = GOAL_ID.parse("00000000-0000-4000-8000-000000000706");
const READING_ID = TASK_ID.parse("00000000-0000-4000-8000-000000000851");
const SEEDS_ID = TASK_ID.parse("00000000-0000-4000-8000-000000000852");

const GOALS: readonly Goal[] = [
  {
    id: LIFE.id,
    name: "Life",
    motivation: "I feel better in a week with walks and music in it.",
    createdAt: new Date("2026-03-01T12:00:00Z"),
    status: "active",
    sharing: { kind: "private" },
  },
  THESIS_GOAL,
  {
    id: SEMINAR_ID,
    name: "Autumn Seminar",
    createdAt: new Date("2025-11-01T12:00:00Z"),
    status: "active",
    sharing: { kind: "joined", owner: "Ada Lovelace" },
  },
  {
    id: PIANO_ID,
    name: "Learn Piano",
    motivation: "Play for my friends.",
    createdAt: new Date("2025-10-01T12:00:00Z"),
    status: "postponed",
    sharing: { kind: "private" },
  },
  {
    id: ARCHIVE_ID,
    name: "Old Drafts",
    createdAt: new Date("2025-06-01T12:00:00Z"),
    status: "deleted",
    sharing: { kind: "private" },
  },
  {
    id: GARDEN_ID,
    name: "Garden",
    createdAt: new Date("2026-04-01T12:00:00Z"),
    status: "active",
    sharing: { kind: "private" },
  },
];

/**
 * What the goals ask for. Thesis and Life have several items for today, which
 * is a Saturday. The seminar's only habit is for Tuesdays and Thursdays, and has
 * one time left this week. The garden's only habit reached its aim on Wednesday.
 */
const SOURCE: Parameters<typeof goalSuggestions>[0] = {
  ...HOME,
  goals: [
    ...HOME.goals,
    sampleHomeGoal({ id: SEMINAR_ID, name: "Autumn Seminar", today: TODAY }),
    sampleHomeGoal({ id: GARDEN_ID, name: "Garden", today: TODAY }),
  ],
  tasks: [
    ...HOME.tasks,
    sampleHomeTask({
      goalId: SEMINAR_ID,
      id: READING_ID,
      text: "Read a paper for the seminar",
      passage: HABITS,
      days: [2, 4],
      aimTimes: 2,
      cadence: "weekly",
    }),
    sampleHomeTask({
      goalId: GARDEN_ID,
      id: SEEDS_ID,
      text: "Water the seedlings",
      passage: HABITS,
      cadence: "weekly",
    }),
  ],
  records: [
    ...HOME.records,
    sampleRecord(READING_ID, "..x...."),
    sampleRecord(SEEDS_ID, "...x..."),
  ],
};

const SUGGESTIONS = goalSuggestions(SOURCE);

/** The suggestions of the day after, a Sunday, when nobody has done anything yet. */
const NEXT_SUGGESTIONS = goalSuggestions({
  ...SOURCE,
  goals: SOURCE.goals.map((goal) => ({ ...goal, today: "2026-12-20" })),
  records: SOURCE.records.map((record) => ({
    ...record,
    ages: record.ages.map((age) => age + 1),
  })),
});

export { GOALS, NEXT_SUGGESTIONS, SUGGESTIONS };
