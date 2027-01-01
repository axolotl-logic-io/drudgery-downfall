import preview from "#.storybook/preview.tsx";
import { itemPage } from "#storybook/shared/goal-page.ts";
import { THESIS_GOAL } from "#storybook/shared/goals.ts";
import { HABIT_RECORD } from "#storybook/shared/habits.ts";
import { itemSection } from "#storybook/shared/items.ts";
import { DONE_TASK, HABIT, HABITS, TASK, TASKS, TODAY } from "#storybook/shared/passages.ts";
import { OWNER_ID } from "#storybook/shared/people.ts";
import { GoalPage } from "@/web/features/goals/goal-page.tsx";

const meta = preview.meta({
  component: GoalPage,
  parameters: { layout: "fullscreen" },
  args: {
    viewer: OWNER_ID,
    goal: THESIS_GOAL,
    section: itemSection(TASKS, TASK),
  },
});

export const Subgoal = meta.story({ decorators: [itemPage(TASK)] });

export const CompletedSubgoal = meta.story({
  decorators: [itemPage(DONE_TASK)],
  args: { section: itemSection(TASKS, DONE_TASK) },
});

export const Habit = meta.story({
  decorators: [itemPage(HABIT)],
  args: {
    section: itemSection(HABITS, HABIT, {
      checkOffs: HABIT_RECORD.days,
    }),
  },
});

/** Done more than once today, which also meets its aim for the week. */
export const HabitDoneTwice = meta.story({
  decorators: [itemPage(HABIT)],
  args: {
    section: itemSection(
      HABITS,
      { ...HABIT, timesToday: 2, timesInPeriod: 4, checkedOff: true },
      { checkOffs: [...HABIT_RECORD.days, { date: TODAY, times: 2 }] },
    ),
  },
});
