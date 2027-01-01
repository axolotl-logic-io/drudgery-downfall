import type { HashEntry } from "storybook/manager-api";
import type { ReviewList } from "./review-list-url.ts";

/**
 * The mark of a story, or of a component that has stories to review. The list
 * can name stories that only another worktree has, and those don't count.
 */
function markOf(list: ReviewList, item: HashEntry): "?" | "✓" | undefined {
  const storyIds = item.type === "component" ? item.children : [item.id];
  const entries = storyIds.flatMap((id) => list[id] ?? []);
  if (entries.length === 0) {
    return undefined;
  }
  return entries.every(({ reviewed }) => reviewed) ? "✓" : "?";
}

export { markOf };
