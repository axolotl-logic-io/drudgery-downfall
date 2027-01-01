import preview from "#.storybook/preview.tsx";
import { PASSAGE_PINS, PASSAGES } from "#storybook/shared/goals.ts";
import { THESIS_ID } from "#storybook/shared/passages.ts";
import { GoalOverview } from "@/web/features/goals/goal-folio.tsx";

const meta = preview.meta({
  component: GoalOverview,
  parameters: {
    layout: "padded",
  },
});

export const Populated = meta.story({
  args: {
    goalId: THESIS_ID,
    passages: PASSAGES,
    pins: PASSAGE_PINS,
    tallies: undefined,
    newPassageZotero: undefined,
  },
});

export const NothingPinned = meta.story({
  args: {
    goalId: THESIS_ID,
    passages: PASSAGES,
    pins: [],
    tallies: undefined,
    newPassageZotero: undefined,
  },
});

export const EmptyGoal = meta.story({
  args: {
    goalId: THESIS_ID,
    passages: [],
    pins: [],
    tallies: undefined,
    newPassageZotero: undefined,
  },
});
