import type { StoryContext } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { HOME_COPY } from "@/copy/features/home/home.ts";
import { INBOX_COPY } from "@/copy/features/inbox/inbox.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import preview from "../../../../.storybook/preview.tsx";
import { INBOX_TASKS, MIDNIGHT, SNOOZED_TASKS } from "../../../shared/inbox.ts";
import { InboxDemo } from "../../../shared/inbox-demo.tsx";

const WALK = "Morning walk";
const WORDS = "Draft 300 words";

// Unfinished recurring tasks from every grimoire. Check one off, or snooze it
// until midnight. The button under the card passes midnight.
const meta = preview.meta({
  component: InboxDemo,
  parameters: {
    layout: "padded",
  },
  args: {
    tasks: INBOX_TASKS,
  },
});

export const Default = meta.story({});

export const Phone = meta.story({
  globals: { viewport: { value: "phone", isRotated: false } },
});

// Everything is checked off, so there is nothing to unsnooze.
export const Empty = meta.story({ args: { tasks: [] } });

export const AllSnoozed = meta.story({ args: { tasks: SNOOZED_TASKS } });

// Unsnooze all brings every snoozed task back and moves the focus to the first.
export const UnsnoozeAll = meta.story({
  args: { tasks: SNOOZED_TASKS },
  play: async ({
    canvas,
    userEvent,
  }: Pick<StoryContext, "canvas" | "userEvent">): Promise<void> => {
    await userEvent.click(
      await canvas.findByRole("button", { name: INBOX_COPY.unsnoozeAll }),
    );
    await expect(
      canvas.getByText(HOME_COPY.recurringCount(INBOX_TASKS.length)),
    ).toBeVisible();
    await expect(
      canvas.getByRole("checkbox", {
        name: PASSAGES_COPY.toggle(WORDS, false),
      }),
    ).toHaveFocus();
  },
});

// Snoozes a task, which hands the focus to the next one, and undoes it. Then
// snoozes it again and passes midnight, which brings it back.
export const SnoozeAndReturn = meta.story({
  play: async ({
    canvas,
    userEvent,
  }: Pick<StoryContext, "canvas" | "userEvent">): Promise<void> => {
    const snoozeWords = { name: INBOX_COPY.snoozeTask(WORDS) };
    await userEvent.click(await canvas.findByRole("button", snoozeWords));
    await expect(
      canvas.getByText(HOME_COPY.recurringCount(INBOX_TASKS.length - 1)),
    ).toBeVisible();
    await expect(
      canvas.getByRole("button", { name: INBOX_COPY.snoozeTask(WALK) }),
    ).toHaveFocus();
    await userEvent.click(
      await canvas.findByRole("button", { name: PASSAGES_COPY.undo }),
    );
    await userEvent.click(await canvas.findByRole("button", snoozeWords));
    await expect(
      canvas.getByText(HOME_COPY.recurringCount(INBOX_TASKS.length - 1)),
    ).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: MIDNIGHT }));
    await expect(canvas.getByText(WORDS)).toBeVisible();
  },
});
