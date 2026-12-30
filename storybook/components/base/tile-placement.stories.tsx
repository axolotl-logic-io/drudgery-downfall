import preview from "#.storybook/preview.tsx";
import { duringReorder } from "#storybook/shared/reorder-frame.tsx";
import type { ReorderTile } from "@/web/base/reorder-context.ts";
import { TilePlacement } from "@/web/base/tile-placement.tsx";

const SELECTED = "tasks";
const TILES: readonly ReorderTile[] = [
  { id: SELECTED, label: "Tasks" },
  { id: "tallies", label: "Exercise" },
  { id: "reading", label: "Reading" },
];

const meta = preview.meta({
  component: TilePlacement,
  args: { id: SELECTED },
  decorators: [duringReorder({ selected: SELECTED, tiles: TILES })],
});

export const Selected = meta.story({});
