import type { ComponentType, JSX } from "react";
import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import { OPEN_TASK } from "#storybook/shared/passages.ts";
import { CompactTaskRow } from "@/components/features/passages/compact-task-row.tsx";

const meta = preview.meta({
  component: CompactTaskRow,
  args: {
    task: OPEN_TASK,
    hasCheckbox: true,
    showNumber: false,
    busy: false,
    card: undefined,
    onSave: fn((): Promise<boolean> => Promise.resolve(true)),
    onEdit: fn(),
  },
  decorators: [
    (Story: ComponentType): JSX.Element => (
      <ul className="flex flex-col">
        <Story />
      </ul>
    ),
  ],
});

export const Compact = meta.story({});
