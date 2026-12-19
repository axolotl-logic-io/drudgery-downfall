import type { JSX } from "react";
import { fn } from "storybook/test";
import { PinnedCard } from "@/client/shared/ui/pinned-card.tsx";
import { PinnedTiles } from "@/client/shared/ui/pinned-tiles.tsx";
import { Icon } from "@/shared/presentation/ui/icon.tsx";
import preview from "../../../../.storybook/preview.tsx";
import { PIN_ROWS } from "../../../fixtures/pins.ts";
import { reorderBy } from "../../../fixtures/reorder.ts";
import { StoryState } from "../../../fixtures/story-state.tsx";

const ORDER: readonly string[] = PIN_ROWS.map(({ id }) => id);
const onPin = fn();

function tiles(
  order: readonly string[],
  change: (next: readonly string[]) => void,
): JSX.Element {
  return (
    <PinnedTiles
      label="Pinned"
      onMove={reorderBy(order, change)}
      tiles={PIN_ROWS.filter(({ id }) => order.includes(id))
        .toSorted((one, two) => order.indexOf(one.id) - order.indexOf(two.id))
        .map((row) => ({
          id: row.id,
          label: row.name,
          paired: false,
          card: (
            <PinnedCard
              heading="h3"
              id={row.id}
              leading={<Icon className="text-primary" name={row.icon} />}
              name={row.name}
              onPin={onPin}
              place="story"
            >
              <p className="px-3 pb-2">{row.size}</p>
            </PinnedCard>
          ),
        }))}
    />
  );
}

// The pinned cards of a page, as tiles that the reader can reorder.
const meta = preview.meta({
  title: "Shared UI/Pinned Tiles",
  component: PinnedTiles,
  tags: ["autodocs"],
});

export const Tiles = meta.story({
  render: () => <StoryState initial={ORDER} view={tiles} />,
});
