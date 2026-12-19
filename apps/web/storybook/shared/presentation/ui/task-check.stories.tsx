import type { JSX } from "react";
import { fn } from "storybook/test";
import { TaskCheck } from "@/shared/presentation/ui/task-check.tsx";
import preview from "../../../../.storybook/preview.tsx";
import { toggleBy } from "../../../fixtures/callbacks.ts";
import { StoryState } from "../../../fixtures/story-state.tsx";

function taskCheck(
  checked: boolean,
  change: (next: boolean) => void,
): JSX.Element {
  return (
    <TaskCheck
      checked={checked}
      label="Water the seedlings"
      onChange={toggleBy(checked, change)}
    />
  );
}

const meta = preview.meta({
  title: "Shared UI/Task Check",
  component: TaskCheck,
  tags: ["autodocs"],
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
