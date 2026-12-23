import { GrimoireSearchResults } from "@/components/features/grimoires/grimoire-search-results.tsx";
import type { GrimoireNameMatch } from "@/domain/features/grimoires/grimoire-search.ts";
import preview from "../../../../.storybook/preview.tsx";
import { ENTRIES } from "../../../fixtures/grimoire-entries.ts";
import { FOUND } from "../../../fixtures/grimoire-folios.ts";

const NAME_MATCHES: readonly GrimoireNameMatch[] = ENTRIES.map(
  ({ quest, resting }) => ({ quest, resting }),
);

// What a search of the Grimoires page finds: grimoires by name, and passages
// by name or by a task in them.
const meta = preview.meta({
  component: GrimoireSearchResults,
  tags: ["autodocs"],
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

export const NoMatches = meta.story({
  args: { query: "constellation", found: { grimoires: [], passages: [] } },
});
