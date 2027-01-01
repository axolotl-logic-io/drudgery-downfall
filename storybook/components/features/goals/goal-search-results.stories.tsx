import preview from "#.storybook/preview.tsx";
import { ENTRIES } from "#storybook/shared/goal-entries.ts";
import { FOUND } from "#storybook/shared/goal-folios.ts";
import type { GoalNameMatch } from "@/domain/features/goals/goal-search.ts";
import { GoalSearchResults } from "@/web/features/goals/goal-search-results.tsx";

const NAME_MATCHES: readonly GoalNameMatch[] = ENTRIES.map(({ goal, resting }) => ({
  goal,
  resting,
}));

const meta = preview.meta({
  component: GoalSearchResults,
  args: { query: "chapter", found: FOUND },
});

export const TaskMatches = meta.story({});

export const GoalMatches = meta.story({
  args: { query: "e", found: { goals: NAME_MATCHES, passages: [] } },
});

export const PassageNameMatches = meta.story({
  args: {
    query: "tasks",
    found: {
      goals: [],
      passages: FOUND.passages.map((match) => ({
        ...match,
        matches: [],
        contents: [],
      })),
    },
  },
});
