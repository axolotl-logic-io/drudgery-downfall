import type { ComponentProps } from "react";
import { fn } from "storybook/test";
import { PinnedCard } from "@/client/features/pins/pinned-card.tsx";
import type { PinnedTiles } from "@/client/features/pins/pinned-tiles.tsx";
import { PIN_ROWS } from "./pins.ts";

const onPin = fn();

function pinnedTiles(
  order: readonly string[],
): ComponentProps<typeof PinnedTiles>["tiles"] {
  return PIN_ROWS.filter(({ id }) => order.includes(id))
    .toSorted((one, two) => order.indexOf(one.id) - order.indexOf(two.id))
    .map((row) => ({
      id: row.id,
      label: row.name,
      paired: false,
      card: (
        <PinnedCard
          as="h3"
          id={row.id}
          leading={<span className="text-primary">{row.glyph}</span>}
          name={row.name}
          onPin={onPin}
          place="story"
        >
          <p className="px-3 pb-2">{row.type}</p>
        </PinnedCard>
      ),
    }));
}

export { pinnedTiles };
