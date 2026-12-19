import { EssayGoalProgress } from "@/shared/presentation/essays/essay-goal-progress.tsx";
import preview from "../../../../.storybook/preview.tsx";

const meta = preview.meta({
  title: "Presentation/Essays/Essay Goal Progress",
  component: EssayGoalProgress,
  tags: ["autodocs"],
  args: { wordGoal: 2000, words: 1240, paragraphs: 9 },
});

export const UnderWay = meta.story({});

export const Reached = meta.story({
  args: { words: 2150, paragraphs: 16 },
});

export const Stacked = meta.story({
  args: { stacked: true },
});

export const NotStarted = meta.story({
  args: { words: 0, paragraphs: 0 },
});
