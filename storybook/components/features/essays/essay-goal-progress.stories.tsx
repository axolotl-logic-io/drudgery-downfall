import preview from "#.storybook/preview.tsx";
import { EssayGoalProgress } from "@/components/features/essays/essay-goal-progress.tsx";

const meta = preview.meta({
  component: EssayGoalProgress,
  args: { wordGoal: 2000, words: 1240, paragraphs: 9 },
});

export const UnderWay = meta.story({});

export const Reached = meta.story({
  args: { words: 2150, paragraphs: 16 },
});

export const Stacked = meta.story({
  args: { className: "grid-cols-1" },
});

export const NotStarted = meta.story({
  args: { words: 0, paragraphs: 0 },
});
