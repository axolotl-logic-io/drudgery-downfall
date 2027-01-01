import preview from "#.storybook/preview.tsx";
import { LIFE_ENTRY } from "#storybook/shared/goal-entries.ts";
import { playOpen } from "#storybook/shared/play-open.ts";
import { GoalWhy } from "@/web/features/goals/goal-why.tsx";

const { goal }: typeof LIFE_ENTRY = LIFE_ENTRY;

const meta = preview.meta({
  component: GoalWhy,
  parameters: {
    layout: "padded",
  },
  args: { goal },
});

export const Written = meta.story({});

export const NotWritten = meta.story({ args: { goal: { id: goal.id, name: goal.name } } });

export const Edit = meta.story({ play: playOpen("dialog") });
