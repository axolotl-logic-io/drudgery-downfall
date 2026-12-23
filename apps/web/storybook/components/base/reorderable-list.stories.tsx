import type { JSX } from "react";
import { ReorderHandle } from "@/components/base/reorder-handle.tsx";
import { ReorderableItem } from "@/components/base/reorderable-item.tsx";
import { ReorderableList } from "@/components/base/reorderable-list.tsx";
import { TilePlacement } from "@/components/base/tile-placement.tsx";
import preview from "../../../.storybook/preview.tsx";
import { reorderBy } from "../../fixtures/reorder.ts";
import { StoryState } from "../../fixtures/story-state.tsx";
import { TASK_NAMES } from "../../fixtures/tasks.ts";

function rows(
  order: readonly string[],
  change: (next: readonly string[]) => void,
): JSX.Element {
  return (
    <ReorderableList
      className="flex flex-col"
      label="Tasks"
      onMove={reorderBy(order, change)}
    >
      {order.map((text) => (
        <ReorderableItem
          className="flex items-center gap-2 border-b border-line/35 py-1"
          id={text}
          key={text}
        >
          <ReorderHandle id={text} text={text} />
          {text}
        </ReorderableItem>
      ))}
    </ReorderableList>
  );
}

function tiles(
  order: readonly string[],
  change: (next: readonly string[]) => void,
): JSX.Element {
  return (
    <ReorderableList
      className="grid grid-cols-2 gap-3"
      label="Pinned"
      layout="tiles"
      onMove={reorderBy(order, change)}
      tiles={order.map((text) => ({ id: text, label: text }))}
    >
      {order.map((text) => (
        <ReorderableItem
          className="relative rounded-box border border-line p-3"
          id={text}
          key={text}
        >
          <span className="flex items-center gap-2">
            <ReorderHandle id={text} text={text} />
            {text}
          </span>
          <TilePlacement id={text} />
        </ReorderableItem>
      ))}
    </ReorderableList>
  );
}

const meta = preview.meta({
  component: ReorderableList,
  tags: ["autodocs"],
  args: { label: "Tasks", className: "", children: null },
});

export const Rows = meta.story({
  render: () => <StoryState initial={TASK_NAMES} view={rows} />,
});

export const ReadOnly = meta.story({
  render: () => (
    <ReorderableList className="flex flex-col" label="Done">
      {TASK_NAMES.map((text) => (
        <ReorderableItem id={text} key={text}>
          <ReorderHandle id={text} text={text} />
          {text}
        </ReorderableItem>
      ))}
    </ReorderableList>
  ),
});

export const Tiles = meta.story({
  render: () => <StoryState initial={TASK_NAMES} view={tiles} />,
});
