import type { ComponentType, JSX } from "react";
import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import {
  HABITS,
  OPEN_TASK,
  RECURRING_TASK,
  TALLIES,
  TASKS,
  THESIS_ID,
} from "#storybook/shared/passages.ts";
import { SEVEN_DAY_TALLY, TALLY_TODAY } from "#storybook/shared/tallies.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { CompactTaskRow } from "@/web/features/passages/compact-task-row.tsx";

const meta = preview.meta({
  component: CompactTaskRow,
  args: {
    task: OPEN_TASK,
    passage: TASKS,
    href: goalPath(THESIS_ID, OPEN_TASK.id),
    showNumber: false,
    busy: false,
    card: undefined,
    onSave: fn((): Promise<boolean> => Promise.resolve(true)),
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

export const Habit = meta.story({
  args: { task: RECURRING_TASK, passage: HABITS, showNumber: true },
});

export const InTallyPassage = meta.story({
  args: {
    task: { ...OPEN_TASK, id: SEVEN_DAY_TALLY.id, text: SEVEN_DAY_TALLY.text },
    passage: TALLIES,
    showNumber: true,
    card: {
      tally: SEVEN_DAY_TALLY,
      today: TALLY_TODAY,
      busy: false,
      changes: { increment: fn(), setToday: fn() },
    },
  },
});
