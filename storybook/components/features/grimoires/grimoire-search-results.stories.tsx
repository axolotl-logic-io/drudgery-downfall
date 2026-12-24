import preview from "#.storybook/preview.tsx";
import { ENTRIES } from "#storybook/shared/grimoire-entries.ts";
import { FOUND } from "#storybook/shared/grimoire-folios.ts";
import { GrimoireSearchResults } from "@/components/features/grimoires/grimoire-search-results.tsx";
import type { GrimoireNameMatch } from "@/domain/features/grimoires/grimoire-search.ts";

const NAME_MATCHES: readonly GrimoireNameMatch[] = ENTRIES.map(
  ({ grimoire, resting }) => ({ grimoire, resting }),
);

// What a search of the Grimoires page finds: grimoires by name, and passages
// by name or by a task in them.
const meta = preview.meta({
  component: GrimoireSearchResults,
  args: { query: "chapter", found: FOUND },
});

export const TaskMatches = meta.story({});

export const GrimoireMatches = meta.story({
  args: { query: "e", found: { grimoires: NAME_MATCHES, passages: [] } },
});

export const PassageNameMatches = meta.story({
  args: {
    query: "tasks",
    found: {
      grimoires: [],
      passages: FOUND.passages.map((match) => ({
        ...match,
        matches: [],
        contents: [],
      })),
    },
  },
});
