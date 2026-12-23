import type { StoryContext } from "@storybook/nextjs-vite";
import type { JSX } from "react";
import { expect, fn } from "storybook/test";
import { ReorderHandle } from "@/components/base/reorder-handle.tsx";
import { ReorderableItem } from "@/components/base/reorderable-item.tsx";
import { ReorderableList } from "@/components/base/reorderable-list.tsx";
import { REORDER_COPY } from "@/copy/shared/reorder.ts";
import preview from "../../../.storybook/preview.tsx";
import { reorderBy } from "../../fixtures/reorder.ts";
import { duringReorder } from "../../fixtures/reorder-frame.tsx";
import { StoryState } from "../../fixtures/story-state.tsx";

const FIRST = "Draft the abstract";
const SECOND = "Book the reading room";
const ORDER: readonly string[] = [FIRST, SECOND];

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
        <ReorderableItem className="flex items-center" id={text} key={text}>
          <ReorderHandle id={text} text={text} />
          {text}
        </ReorderableItem>
      ))}
    </ReorderableList>
  );
}

// The handle that moves one item of a reorderable list. Outside a list that
// takes moves, it shows nothing.
const meta = preview.meta({
  component: ReorderHandle,
  tags: ["autodocs"],
  args: { id: FIRST, text: FIRST },
  decorators: [duringReorder({})],
});

export const Ready = meta.story({});

export const Selected = meta.story({
  decorators: [duringReorder({ selected: FIRST, select: fn() })],
});

export const Disabled = meta.story({ args: { disabled: true } });

export const MovedByKeyboard = meta.story({
  render: () => <StoryState initial={ORDER} view={rows} />,
  play: async ({
    canvas,
    userEvent,
  }: Pick<StoryContext, "canvas" | "userEvent">): Promise<void> => {
    canvas.getByRole("button", { name: REORDER_COPY.reorder(FIRST) }).focus();
    await userEvent.keyboard("{ArrowDown}");
    const [first] = canvas.getAllByRole("listitem");
    await expect(first).toHaveTextContent(SECOND);
  },
});
