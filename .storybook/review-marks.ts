import { createElement, type ReactNode, useSyncExternalStore } from "react";
import { Button } from "storybook/internal/components";
import { addons, type HashEntry, types, useStorybookState } from "storybook/manager-api";
import { REVIEW_LIST_URL, type ReviewList } from "./review-list-url.ts";

// Marks the stories that `npx needs-review` lists in the sidebar, and adds a
// button that marks the open story as reviewed.
const ID = "review-marks";
const REFRESH_MS = 5000;

// The dark circle keeps the colors readable on the gold row of the open story.
const MARK_STYLE = {
  display: "inline-grid",
  placeItems: "center",
  width: 18,
  height: 18,
  marginInlineStart: 8,
  borderRadius: "50%",
  background: "rgb(24, 19, 21)",
  fontWeight: 700,
  lineHeight: 1,
};
const MARK_COLORS = { "?": "rgb(255, 130, 200)", "✓": "rgb(130, 215, 130)" };

let list: ReviewList = {};
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function useReviewList(): ReviewList {
  return useSyncExternalStore(subscribe, () => list);
}

async function load(query = "", method = "GET"): Promise<void> {
  const response = await fetch(`${REVIEW_LIST_URL}${query}`, { method });
  const latest = await response.json();
  if (JSON.stringify(latest) !== JSON.stringify(list)) {
    list = latest;
    for (const listener of listeners) {
      listener();
    }
  }
}

/** The mark of a story, or of a component that has stories to review. */
function markOf(
  current: ReviewList,
  { id, type }: HashEntry,
): keyof typeof MARK_COLORS | undefined {
  const entries = Object.entries(current).filter(([storyId]) =>
    type === "component" ? storyId.startsWith(`${id}--`) : storyId === id,
  );
  if (entries.length === 0) {
    return undefined;
  }
  return entries.every(([, { reviewed }]) => reviewed) ? "✓" : "?";
}

function SidebarLabel({ item }: { readonly item: HashEntry }): ReactNode {
  const mark = markOf(useReviewList(), item);
  if (mark === undefined) {
    return item.name;
  }
  const title = mark === "?" ? "To review" : "Reviewed";
  const style = { ...MARK_STYLE, color: MARK_COLORS[mark] };
  return [item.name, createElement("span", { key: ID, style, title }, mark)];
}

function ReviewButton(): ReactNode {
  const { storyId } = useStorybookState();
  const entry = useReviewList()[storyId];
  if (entry === undefined) {
    return null;
  }
  const { note, reviewed } = entry;
  return createElement(
    Button,
    {
      variant: reviewed ? "ghost" : "solid",
      size: "small",
      ariaLabel: false,
      tooltip: note,
      onClick: () => load(`?story=${storyId}&reviewed=${!reviewed}`, "POST"),
    },
    reviewed ? "✓ Reviewed" : "Mark as reviewed",
  );
}

addons.setConfig({
  sidebar: { renderLabel: (item: HashEntry) => createElement(SidebarLabel, { item }) },
});

addons.register(ID, () => {
  const refresh = (): void => {
    // It fails while Storybook restarts. The next turn tries again.
    load().catch(() => undefined);
  };
  refresh();
  setInterval(refresh, REFRESH_MS);
  addons.add(`${ID}/button`, {
    title: "Review",
    type: types.TOOL,
    match: ({ viewMode }) => viewMode === "story",
    render: ReviewButton,
  });
});
