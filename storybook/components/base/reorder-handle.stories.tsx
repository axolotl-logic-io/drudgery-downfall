import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import { duringReorder } from "#storybook/shared/reorder-frame.tsx";
import { ReorderHandle } from "@/components/base/reorder-handle.tsx";

const TEXT = "Draft the abstract";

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
