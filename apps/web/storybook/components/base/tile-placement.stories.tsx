import type { ReorderTile } from "@/components/base/reorder-context.ts";
import { TilePlacement } from "@/components/base/tile-placement.tsx";
import preview from "../../../.storybook/preview.tsx";
import { duringReorder } from "../../shared/reorder-frame.tsx";

const SELECTED = "tasks";
const TILES: readonly ReorderTile[] = [
  { id: SELECTED, label: "Tasks" },
  { id: "tallies", label: "Exercise" },
  { id: "reading", label: "Reading" },
];

// The controls that place a selected tile next to another. A tile that isn't
// selected shows none.
const meta = preview.meta({
  component: TilePlacement,
  args: { id: SELECTED },
  decorators: [duringReorder({ selected: SELECTED, tiles: TILES })],
});

export const Selected = meta.story({});
