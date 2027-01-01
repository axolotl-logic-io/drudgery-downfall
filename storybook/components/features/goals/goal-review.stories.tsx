import preview from "#.storybook/preview.tsx";
import { ENTRIES } from "#storybook/shared/goal-entries.ts";
import { GoalReview } from "@/web/features/goals/goal-review.tsx";

const meta = preview.meta({
  component: GoalReview,
  args: {
    goals: ENTRIES.map(({ goal: { id, name, motivation = "" }, openTasks }, index) => ({
      id,
      name,
      motivation,
      tasks: openTasks,
      habits: index,
      tallies: 0,
      essays: index % 2,
      lists: 0,
    })),
  },
});

export const Default = meta.story({});
