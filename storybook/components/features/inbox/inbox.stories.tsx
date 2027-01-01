import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import { INBOX_ITEMS, SNOOZED_ITEMS } from "#storybook/shared/home.ts";
import { MOVE_GOALS } from "#storybook/shared/passages.ts";
import { Inbox } from "@/web/features/inbox/inbox.tsx";

const meta = preview.meta({
  component: Inbox,
  parameters: {
    layout: "padded",
  },
  args: {
    items: INBOX_ITEMS,
    moveGoals: MOVE_GOALS,
    changes: { run: fn(() => Promise.resolve(true)), busy: false },
    onDone: fn(() => Promise.resolve(true)),
    onCount: fn(),
    onSnooze: fn(),
    onUnsnoozeAll: fn(),
  },
});

export const Default = meta.story({});

export const Phone = meta.story({
  globals: { viewport: { value: "phone", isRotated: false } },
});

export const Empty = meta.story({ args: { items: [] } });

export const AllSnoozed = meta.story({ args: { items: SNOOZED_ITEMS } });
