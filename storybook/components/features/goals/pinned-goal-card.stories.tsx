import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import { LIFE_ENTRY, THESIS_ENTRY } from "#storybook/shared/goal-entries.ts";
import { PASSAGES } from "#storybook/shared/goals.ts";
import { LIFE_ID, SECTION_TWO, TASKS, THESIS_ID } from "#storybook/shared/passages.ts";
import type { GoalFolio } from "@/shared/features/goals/goals-view.ts";
import { PinnedGoalCard } from "@/web/features/goals/pinned-goal-card.tsx";

const THESIS_FOLIO: GoalFolio = {
  id: THESIS_ID,
  passages: PASSAGES,
  defaultPassages: [TASKS.id],
  tallies: undefined,
  labels: [SECTION_TWO],
};

const meta = preview.meta({
  component: PinnedGoalCard,
  parameters: {
    layout: "padded",
  },
  args: {
    onPin: fn(),
    onShow: fn(),
  },
});

export const SinglePassage = meta.story({
  args: {
    entry: THESIS_ENTRY,
    folio: THESIS_FOLIO,
    shown: PASSAGES.filter(({ passage }) => passage.id === TASKS.id),
  },
});

export const PairedPassages = meta.story({
  args: {
    entry: THESIS_ENTRY,
    folio: THESIS_FOLIO,
    shown: PASSAGES,
  },
});

export const JustPinned = meta.story({
  args: {
    entry: LIFE_ENTRY,
    folio: undefined,
    shown: [],
  },
});

export const WithoutPassages = meta.story({
  args: {
    entry: { ...LIFE_ENTRY, openTasks: 0, habitCount: 0 },
    folio: {
      id: LIFE_ID,
      passages: [],
      defaultPassages: [],
      tallies: undefined,
      labels: [],
    },
    shown: [],
  },
});
