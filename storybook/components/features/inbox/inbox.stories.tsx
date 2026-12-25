import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import { INBOX_TASKS, SNOOZED_TASKS } from "#storybook/shared/inbox.ts";
import { Inbox } from "@/components/features/inbox/inbox.tsx";

const meta = preview.meta({
  component: Inbox,
  parameters: {
    layout: "padded",
  },
  args: {
    tasks: INBOX_TASKS,
    onCheckOff: fn(),
    onSnooze: fn(),
    onUnsnoozeAll: fn(),
  },
});

export const Default = meta.story({});

export const Phone = meta.story({
  globals: { viewport: { value: "phone", isRotated: false } },
});

export const Empty = meta.story({ args: { tasks: [] } });

export const AllSnoozed = meta.story({ args: { tasks: SNOOZED_TASKS } });
