import type { JSX } from "react";
import preview from "#.storybook/preview.tsx";
import { pinnedTiles } from "#storybook/shared/pinned-tiles.tsx";
import { PIN_ROWS } from "#storybook/shared/pins.ts";
import { reorderBy } from "#storybook/shared/reorder.ts";
import { StoryState } from "#storybook/shared/story-state.tsx";
import { PinnedTiles } from "@/components/features/pins/pinned-tiles.tsx";

const ORDER: readonly string[] = PIN_ROWS.map(({ id }) => id);

function tiles(
  order: readonly string[],
  change: (next: readonly string[]) => void,
): JSX.Element {
  return (
    <PinnedTiles
      label="Pinned"
      onMove={reorderBy(order, change)}
      tiles={pinnedTiles(order)}
    />
  );
}

// The pinned cards of a page, as tiles that the reader can reorder.
const meta = preview.meta({
  component: PinnedTiles,
});

export const Tiles = meta.story({
  render: () => <StoryState initial={ORDER} view={tiles} />,
});
