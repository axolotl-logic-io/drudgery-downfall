import { SearchHighlight } from "@/shared/presentation/ui/search-highlight.tsx";
import preview from "../../../../.storybook/preview.tsx";

const meta = preview.meta({
  title: "Shared UI/Search Highlight",
  component: SearchHighlight,
  tags: ["autodocs"],
  args: {
    text: "Press the specimens flat, then press the labels beside them.",
    query: "press",
  },
});

export const SeveralMatches = meta.story({});

export const NoMatch = meta.story({
  args: { query: "archive" },
});

export const EmptyQuery = meta.story({
  args: { query: "" },
});
