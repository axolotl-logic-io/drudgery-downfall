import { fn } from "storybook/test";
import { ReorderHandle } from "@/components/base/reorder-handle.tsx";
import preview from "../../../.storybook/preview.tsx";
import { duringReorder } from "../../shared/reorder-frame.tsx";

const TEXT = "Draft the abstract";

// The handle that moves one item of a reorderable list. Outside a list that
// takes moves, it shows nothing.
const meta = preview.meta({
  component: ReorderHandle,
  args: { id: TEXT, text: TEXT },
  decorators: [duringReorder({})],
});

export const Ready = meta.story({});

export const Selected = meta.story({
  decorators: [duringReorder({ selected: TEXT, select: fn() })],
});

export const Disabled = meta.story({ args: { disabled: true } });
