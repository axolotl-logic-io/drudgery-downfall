import type { ComponentType, JSX } from "react";
import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import {
  DONE_TASK,
  OPEN_TASK,
  RECURRING_TASK,
  TASKS,
} from "#storybook/shared/passages.ts";
import { TaskRow } from "@/components/features/passages/task-row.tsx";

const meta = preview.meta({
  component: TaskRow,
  args: {
    task: OPEN_TASK,
    passage: TASKS,
    onSave: fn((): Promise<boolean> => Promise.resolve(true)),
    busy: false,
    match: "",
    compact: false,
    showNumber: true,
    layout: "rows",
    onOpenMove: fn(),
    onEdit: fn(),
    onSplit: fn(),
  },
  decorators: [
    (Story: ComponentType): JSX.Element => (
      <ul className="flex flex-col">
        <Story />
      </ul>
    ),
  ],
});

export const OpenTask = meta.story({});

export const Recurring = meta.story({ args: { task: RECURRING_TASK } });

export const CheckedOff = meta.story({ args: { task: DONE_TASK } });

export const Matching = meta.story({ args: { match: "argument" } });

export const Compact = meta.story({
  args: { compact: true, showNumber: false },
});

export const Busy = meta.story({ args: { busy: true } });
