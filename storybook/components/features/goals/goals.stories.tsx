import preview from "#.storybook/preview.tsx";
import { ENTRIES } from "#storybook/shared/goal-entries.ts";
import { FOLIOS, FOUND, GOAL_PINS } from "#storybook/shared/goal-folios.ts";
import { Goals } from "@/web/features/goals/goals.tsx";

const meta = preview.meta({
  title: "components/features/goals/goals",
  component: Goals,
  parameters: {
    layout: "padded",
  },
});

export const Populated = meta.story({
  args: {
    query: "",
    browsing: {
      entries: ENTRIES,
      pins: GOAL_PINS,
      folios: FOLIOS,
    },
    found: undefined,
  },
});

export const SearchMatches = meta.story({
  args: { query: "chapter", browsing: undefined, found: FOUND },
});

export const NoSearchMatches = meta.story({
  args: {
    query: "constellation",
    browsing: undefined,
    found: { goals: [], passages: [] },
  },
});

export const NoGoals = meta.story({
  args: {
    query: "",
    browsing: { entries: [], pins: [], folios: [] },
    found: undefined,
  },
});
