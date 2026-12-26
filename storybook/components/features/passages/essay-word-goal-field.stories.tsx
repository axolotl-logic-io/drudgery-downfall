import { createRef } from "react";
import preview from "#.storybook/preview.tsx";
import { EssayWordGoalField } from "@/client/features/passages/essay-word-goal-field.tsx";

const meta = preview.meta({
  component: EssayWordGoalField,
  args: { goalRef: createRef<HTMLInputElement>(), initialValue: "" },
});

export const NoGoal = meta.story({});
