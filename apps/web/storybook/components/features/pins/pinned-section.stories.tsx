import type { JSX } from "react";
import { fn } from "storybook/test";
import { PinnedSection } from "@/components/features/pins/pinned-section.tsx";
import preview from "../../../../.storybook/preview.tsx";
import { pinnedTiles } from "../../../shared/pinned-tiles.tsx";
import { PIN_ROWS } from "../../../shared/pins.ts";
import { reorderBy } from "../../../shared/reorder.ts";
import { StoryState } from "../../../shared/story-state.tsx";

const ORDER: readonly string[] = PIN_ROWS.map(({ id }) => id);
const EMPTY = "To show a passage here, select its pin below.";

function section(
  order: readonly string[],
  change: (next: readonly string[]) => void,
): JSX.Element {
  return (
    <PinnedSection
      empty={EMPTY}
      onMove={reorderBy(order, change)}
      tiles={pinnedTiles(order)}
      title="Pinned"
    />
  );
}

// A page's pinned cards under their heading.
const meta = preview.meta({
  component: PinnedSection,
  args: {
    title: "Pinned",
    empty: EMPTY,
    tiles: [],
    onMove: fn(() => Promise.resolve(true)),
  },
});

export const WithCards = meta.story({
  render: () => <StoryState initial={ORDER} view={section} />,
});

export const Empty = meta.story({});

export const EmptyWithoutNotice = meta.story({ args: { empty: undefined } });
