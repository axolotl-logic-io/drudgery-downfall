import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import { TaskCheck } from "@/components/base/task-check.tsx";

const meta = preview.meta({
  component: TaskCheck,
  args: {
    checked: false,
    label: "Water the seedlings",
    onChange: fn(),
  },
});

export const Unchecked = meta.story({});

export const Checked = meta.story({
  args: { checked: true },
});

export const Compact = meta.story({
  args: { compact: true },
});
