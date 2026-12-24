import { createRef } from "react";
import { EssayWordGoalField } from "@/components/features/passages/essay-word-goal-field.tsx";
import preview from "../../../../.storybook/preview.tsx";

// An essay's word goal in its settings, and the paragraph goal it gives.
const meta = preview.meta({
  component: EssayWordGoalField,
  args: { goalRef: createRef<HTMLInputElement>(), initialValue: "" },
});

export const NoGoal = meta.story({});

export const WithGoal = meta.story({ args: { initialValue: "2500" } });
