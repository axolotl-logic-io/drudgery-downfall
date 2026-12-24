import type { JSX } from "react";
import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import { toggleBy } from "#storybook/shared/callbacks.ts";
import { StoryState } from "#storybook/shared/story-state.tsx";
import { TaskCheck } from "@/components/base/task-check.tsx";

function taskCheck(
  isChecked: boolean,
  change: (next: boolean) => void,
): JSX.Element {
  return (
    <TaskCheck
      checked={isChecked}
      label="Water the seedlings"
      onChange={toggleBy(isChecked, change)}
    />
  );
}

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

export const Disabled = meta.story({
  args: { disabled: true },
});

export const Toggles = meta.story({
  render: () => <StoryState initial={false} view={taskCheck} />,
});
