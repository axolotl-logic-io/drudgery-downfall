import type { ComponentType, JSX } from "react";
import { fn } from "storybook/test";
import {
  type Reorder,
  ReorderContext,
} from "@/components/base/reorder-context.ts";

// What a list gives its items while nothing moves.
const IDLE: Reorder = {
  drag: undefined,
  selected: undefined,
  tiles: [],
  select: undefined,
  placeTile: fn(),
  closePlacement: fn(),
  start: fn(),
  move: fn(),
  drop: fn(),
  cancel: fn(),
  keyboard: fn(),
};

// A story's decorator that puts it in a list caught partway through a move,
// as state describes. Stories of a list's parts can't drag to get there.
function duringReorder(
  state: Partial<Reorder>,
): (Story: ComponentType) => JSX.Element {
  const reorder: Reorder = { ...IDLE, ...state };
  return (Story: ComponentType): JSX.Element => (
    <ReorderContext value={reorder}>
      <Story />
    </ReorderContext>
  );
}

export { duringReorder };
