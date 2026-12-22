import type { ComponentType, JSX } from "react";
import { fn } from "storybook/test";
import { TaskRow } from "@/components/features/passages/task-row.tsx";
import preview from "../../../../.storybook/preview.tsx";
import {
  DONE_TASK,
  OPEN_TASK,
  RECURRING_TASK,
  TASKS,
} from "../../../fixtures/passages.ts";

const meta = preview.meta({
  component: TaskRow,
  tags: ["autodocs"],
  args: {
    item: OPEN_TASK,
    list: TASKS,
    run: fn((): Promise<boolean> => Promise.resolve(true)),
    busy: false,
    match: "",
    compact: false,
    showNumber: true,
    layout: "rows",
    showMove: fn(),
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

export const OpenTask = meta.story({});

export const Recurring = meta.story({ args: { item: RECURRING_TASK } });

export const CheckedOff = meta.story({ args: { item: DONE_TASK } });

export const Matching = meta.story({ args: { match: "argument" } });

export const Compact = meta.story({
  args: { compact: true, showNumber: false },
});

export const Busy = meta.story({ args: { busy: true } });
