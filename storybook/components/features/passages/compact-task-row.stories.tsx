import type { ComponentType, JSX } from "react";
import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import { OPEN_TASK, RECURRING_TASK } from "#storybook/shared/passages.ts";
import { SEVEN_DAY_TALLY, TALLY_TODAY } from "#storybook/shared/tallies.ts";
import { CompactTaskRow } from "@/components/features/passages/compact-task-row.tsx";

// A task's short line on its grimoire's card on Grimoires.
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

export const Recurring = meta.story({
  args: { task: RECURRING_TASK, showNumber: true },
});

export const InTallyPassage = meta.story({
  args: {
    task: { ...OPEN_TASK, id: SEVEN_DAY_TALLY.id, text: SEVEN_DAY_TALLY.text },
    hasCheckbox: false,
    showNumber: true,
    card: {
      tally: SEVEN_DAY_TALLY,
      today: TALLY_TODAY,
      busy: false,
      changes: { increment: fn(), setToday: fn() },
    },
  },
});
