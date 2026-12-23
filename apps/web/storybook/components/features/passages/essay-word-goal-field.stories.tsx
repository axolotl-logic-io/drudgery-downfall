import type { StoryContext } from "@storybook/nextjs-vite";
import { createRef } from "react";
import { expect } from "storybook/test";
import { paragraphGoal } from "@/components/features/essays/essay-goal.ts";
import { EssayWordGoalField } from "@/components/features/passages/essay-word-goal-field.tsx";
import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";
import preview from "../../../../.storybook/preview.tsx";

const WORD_GOAL = 1200;

// An essay's word goal in its settings, and the paragraph goal it gives.
const meta = preview.meta({
  component: EssayWordGoalField,
  tags: ["autodocs"],
  args: { goalRef: createRef<HTMLInputElement>(), initialValue: "" },
});

export const NoGoal = meta.story({});

export const WithGoal = meta.story({ args: { initialValue: "2500" } });

export const TypedGoal = meta.story({
  play: async ({
    canvas,
    userEvent,
  }: Pick<StoryContext, "canvas" | "userEvent">): Promise<void> => {
    await userEvent.type(
      canvas.getByRole("spinbutton", { name: ESSAY_COPY.wordGoal }),
      String(WORD_GOAL),
    );
    await expect(
      canvas.getByText(
        ESSAY_COPY.paragraphGoalPreview(paragraphGoal(WORD_GOAL)),
      ),
    ).toBeVisible();
  },
});
