import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import { INBOX_TASKS, SNOOZED_TASKS } from "#storybook/shared/inbox.ts";
import { MOVE_GRIMOIRES } from "#storybook/shared/passages.ts";
import { Inbox } from "@/client/features/inbox/inbox.tsx";

const meta = preview.meta({
  component: Inbox,
  parameters: {
    layout: "padded",
  },
  args: {
    tasks: INBOX_TASKS,
    moveGrimoires: MOVE_GRIMOIRES,
    changes: { run: fn(() => Promise.resolve(true)), busy: false },
    onCheckOff: fn(() => Promise.resolve(true)),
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
