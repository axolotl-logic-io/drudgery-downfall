import preview from "#.storybook/preview.tsx";
import { ADDRESS, DRAFT_VIEW } from "#storybook/shared/essays.ts";
import { EssayTools } from "@/components/features/essays/essay-tools.tsx";

const WORD_GOAL = 1000;
const GOAL_PARAGRAPHS = 10;
const OVER_GOAL_WORDS = 1215;

// The panel beside an essay: its word count, its goal, the words written
// each day, and a link to export the essay.
const meta = preview.meta({
  component: EssayTools,
  args: {
    address: ADDRESS,
    view: DRAFT_VIEW,
  },
});

export const WithoutGoal = meta.story({});

export const WithGoal = meta.story({
  args: {
    view: {
      ...DRAFT_VIEW,
      wordGoal: WORD_GOAL,
      paragraphCount: GOAL_PARAGRAPHS,
    },
  },
});

export const GoalReached = meta.story({
  args: {
    view: {
      ...DRAFT_VIEW,
      wordGoal: WORD_GOAL,
      count: WORD_GOAL,
      paragraphCount: GOAL_PARAGRAPHS,
    },
  },
});

export const GoalPassed = meta.story({
  args: {
    view: {
      ...DRAFT_VIEW,
      wordGoal: WORD_GOAL,
      count: OVER_GOAL_WORDS,
      paragraphCount: GOAL_PARAGRAPHS,
    },
  },
});

export const SingleWord = meta.story({
  args: {
    view: {
      ...DRAFT_VIEW,
      count: 1,
      paragraphCount: 1,
      days: [{ date: DRAFT_VIEW.today, total: 1 }],
    },
  },
});
