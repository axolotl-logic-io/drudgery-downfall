import { SearchHighlight } from "@/components/base/search-highlight.tsx";
import preview from "../../../.storybook/preview.tsx";

const meta = preview.meta({
  component: SearchHighlight,
  args: {
    text: "Press the specimens flat, then press the labels beside them.",
    query: "press",
  },
});

export const SeveralMatches = meta.story({});

export const InMutedText = meta.story({
  render: () => (
    <p className="text-muted">
      <SearchHighlight query="press" text="Press the specimens flat." />
    </p>
  ),
});

export const NoMatch = meta.story({
  args: { query: "archive" },
});

export const EmptyQuery = meta.story({
  args: { query: "" },
});
