import type { StoryContext } from "@storybook/nextjs-vite";
import { expect, fn } from "storybook/test";
import type { ReorderTile } from "@/components/base/reorder-context.ts";
import { TilePlacement } from "@/components/base/tile-placement.tsx";
import { REORDER_COPY } from "@/copy/shared/reorder.ts";
import preview from "../../../.storybook/preview.tsx";
import { duringReorder } from "../../fixtures/reorder-frame.tsx";

const SELECTED = "tasks";
const TILES: readonly ReorderTile[] = [
  { id: SELECTED, label: "Tasks" },
  { id: "tallies", label: "Exercise" },
  { id: "reading", label: "Reading" },
];
const placeTile = fn();

// The controls that place a selected tile next to another. A tile that isn't
// selected shows none.
const meta = preview.meta({
  component: TilePlacement,
  tags: ["autodocs"],
  args: { id: SELECTED },
  decorators: [duringReorder({ selected: SELECTED, tiles: TILES, placeTile })],
});

export const Selected = meta.story({});

export const PlacedByAnotherTile = meta.story({
  play: async ({
    canvas,
    userEvent,
  }: Pick<StoryContext, "canvas" | "userEvent">): Promise<void> => {
    await userEvent.selectOptions(
      canvas.getByRole("combobox", { name: REORDER_COPY.relativeTo }),
      "reading",
    );
    await userEvent.click(
      canvas.getByRole("button", {
        name: REORDER_COPY.place("left", "Reading"),
      }),
    );
    await expect(placeTile).toHaveBeenCalledWith("reading", "left");
  },
});
