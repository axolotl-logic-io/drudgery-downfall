import type { ComponentType, JSX } from "react";
import { fn } from "storybook/test";
import {
  type Reorder,
  ReorderContext,
} from "@/components/base/reorder-context.ts";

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
