import preview from "#.storybook/preview.tsx";
import { ACTIVE_GOALS_MAX } from "@/shared/constants/goals.ts";
import { NewGoal } from "@/web/features/goals/new-goal.tsx";

const meta = preview.meta({
  component: NewGoal,
  args: {
    active: 2,
  },
});

export const Default = meta.story({});

export const NoRoom = meta.story({
  args: {
    active: ACTIVE_GOALS_MAX,
  },
});
