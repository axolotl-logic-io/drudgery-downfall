import type { ComponentType, JSX } from "react";
import { ReorderableItem } from "@/components/base/reorderable-item.tsx";
import preview from "../../../.storybook/preview.tsx";
import { duringReorder } from "../../fixtures/reorder-frame.tsx";

const ITEM = "Draft the abstract";
const DRAGGED = "Book the reading room";

function listFrame(Story: ComponentType): JSX.Element {
  return (
    <ul className="flex flex-col">
      <Story />
    </ul>
  );
}

// One item of a reorderable list, and the marks that show where a dragged
// item would go.
const meta = preview.meta({
  component: ReorderableItem,
  tags: ["autodocs"],
  args: { id: ITEM, children: ITEM, className: "py-2" },
  decorators: [listFrame],
});

export const AtRest = meta.story({});

export const Indented = meta.story({ args: { depth: 2 } });

export const Dragged = meta.story({
  decorators: [duringReorder({ drag: { id: ITEM } })],
});

export const DropBefore = meta.story({
  decorators: [
    duringReorder({
      drag: {
        id: DRAGGED,
        destination: {
          target: ITEM,
          row: { edge: "before", marker: ITEM, parentId: null, indent: 0 },
        },
      },
    }),
  ],
});

export const DropAfter = meta.story({
  decorators: [
    duringReorder({
      drag: {
        id: DRAGGED,
        destination: {
          target: undefined,
          row: { edge: "after", marker: ITEM, parentId: null, indent: 0 },
        },
      },
    }),
  ],
});

export const DropInside = meta.story({
  args: { container: true },
  decorators: [
    duringReorder({
      drag: {
        id: DRAGGED,
        destination: {
          target: undefined,
          row: { edge: "inside", marker: ITEM, parentId: ITEM, indent: 0 },
        },
      },
    }),
  ],
});
