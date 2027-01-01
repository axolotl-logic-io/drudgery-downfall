import preview from "#.storybook/preview.tsx";
import { HABIT_GOALS } from "#storybook/shared/home.ts";
import { STREAK_PASSAGES } from "#storybook/shared/passages.ts";
import { HabitsWidget } from "@/web/features/streaks/habits-widget.tsx";

const meta = preview.meta({
  component: HabitsWidget,
  parameters: {
    layout: "padded",
  },
  args: {
    goals: HABIT_GOALS,
    taskPassages: STREAK_PASSAGES,
  },
});

export const Default = meta.story({});

export const Phone = meta.story({
  globals: { viewport: { value: "phone", isRotated: false } },
});

export const Empty = meta.story({ args: { goals: [] } });

export const EmptyWithoutGoals = meta.story({
  args: { goals: [], taskPassages: { choices: [], defaultId: undefined } },
});
