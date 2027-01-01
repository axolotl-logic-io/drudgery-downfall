import type { ComponentType, JSX } from "react";
import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import {
  DONE_TASK,
  HABITS,
  OPEN_TASK,
  RECURRING_TASK,
  TASKS,
  THESIS_ID,
} from "#storybook/shared/passages.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { TaskRow } from "@/web/features/passages/task-row.tsx";

const meta = preview.meta({
  component: TaskRow,
  args: {
    task: OPEN_TASK,
    passage: TASKS,
    href: goalPath(THESIS_ID, OPEN_TASK.id),
    onSave: fn((): Promise<boolean> => Promise.resolve(true)),
    busy: false,
    match: "",
    layout: "rows",
    onOpen: fn(),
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

export const Habit = meta.story({ args: { task: RECURRING_TASK, passage: HABITS } });

export const CheckedOff = meta.story({ args: { task: DONE_TASK } });

export const Matching = meta.story({ args: { match: "argument" } });

export const Busy = meta.story({ args: { busy: true } });
