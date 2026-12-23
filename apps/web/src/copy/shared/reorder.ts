// A reorderable list's handles and what a screen reader hears after a move
// (src/components/base/reorderable-list.tsx).
const REORDER_COPY = {
  reorder: (text: string): string => `Reorder “${text}”`,
  dragHint: "Drag to reorder, or use the up and down arrow keys",
  tileHint: "Drag to arrange, or choose a placement with this handle",
  relativeTo: "Relative to",
  place: (edge: "above" | "below" | "left" | "right", text: string): string => {
    if (edge === "left" || edge === "right") {
      return `Place to the ${edge} of “${text}”`;
    }
    return `Place ${edge} “${text}”`;
  },
  reordered: "Order saved.",
  moved: "Move saved.",
  failed: "The order couldn’t be saved. Try again.",
} as const;

export { REORDER_COPY };
