import { BROWSING } from "#storybook/shared/goals.ts";
import { HOME } from "#storybook/shared/home.ts";
import { HABITS, TODAY } from "#storybook/shared/passages.ts";
import { sampleHomeGoal, sampleHomeTask, sampleRecord } from "#tests/shared/home-test-kit.ts";
import type { GoalListEntry } from "@/domain/features/goals/goal-list.ts";
import type { InboxItem } from "@/domain/features/inbox/inbox-item.ts";
import { TASK_ID } from "@/domain/features/passages/task.ts";
import { GOAL_ID } from "@/domain/shared/ids.ts";
import { inboxItems } from "@/rules/features/inbox/inbox.ts";

const SEMINAR_ID = GOAL_ID.parse("00000000-0000-4000-8000-000000000703");
const GARDEN_ID = GOAL_ID.parse("00000000-0000-4000-8000-000000000706");
const READING_ID = TASK_ID.parse("00000000-0000-4000-8000-000000000851");
const SEEDS_ID = TASK_ID.parse("00000000-0000-4000-8000-000000000852");

const GARDEN_ENTRY: GoalListEntry = {
  goal: {
    id: GARDEN_ID,
    name: "Garden",
    createdAt: new Date("2026-04-01T12:00:00Z"),
    status: "active",
    sharing: { kind: "private" },
  },
  lastActive: new Date("2026-12-19T08:00:00Z"),
  openTasks: 0,
  habitCount: 1,
  activity: "Today",
};

const GOAL_CARD_ENTRIES: readonly GoalListEntry[] = [...BROWSING.entries, GARDEN_ENTRY];

/**
 * What the Menu could show. Thesis and Life have several items for today, which
 * is a Saturday. The seminar's only habit is for Tuesdays and Thursdays, and has
 * one time left this week. The garden's only habit reached its aim on Wednesday.
 */
const GOAL_CARD_ITEMS: readonly InboxItem[] = inboxItems({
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
});

export { GOAL_CARD_ENTRIES, GOAL_CARD_ITEMS };
