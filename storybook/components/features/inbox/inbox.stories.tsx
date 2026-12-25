import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import { INBOX_TASKS, SNOOZED_TASKS } from "#storybook/shared/inbox.ts";
import { Inbox } from "@/components/features/inbox/inbox.tsx";

// Unfinished tasks from every grimoire, recurring ones first. The stories keep
// no changes; home-inbox.tsx saves them.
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

// Everything is checked off, so there is nothing to unsnooze.
export const Empty = meta.story({ args: { tasks: [] } });

export const AllSnoozed = meta.story({ args: { tasks: SNOOZED_TASKS } });
