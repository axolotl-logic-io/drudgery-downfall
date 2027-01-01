import preview from "#.storybook/preview.tsx";
import { GOAL_SUMMARIES } from "#storybook/shared/home.ts";
import { GoalsWidget } from "@/web/features/goals/goals-widget.tsx";

const meta = preview.meta({
  component: GoalsWidget,
  parameters: {
    layout: "padded",
  },
  args: { goals: GOAL_SUMMARIES },
});

export const Default = meta.story({});

export const Phone = meta.story({
  globals: { viewport: { value: "phone", isRotated: false } },
});

export const Empty = meta.story({ args: { goals: [] } });
