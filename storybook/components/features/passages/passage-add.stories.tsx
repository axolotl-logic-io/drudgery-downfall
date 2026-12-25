import { createRef } from "react";
import { expect, fn, screen } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import {
  OPEN_TASK,
  TASK_PASSAGE_TASKS,
  TASKS,
} from "#storybook/shared/passages.ts";
import type { PlayContext } from "#storybook/shared/play-open.ts";
import { PassageAdd } from "@/components/features/passages/passage-add.tsx";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { CADENCE_COPY } from "@/copy/features/streaks/cadence.ts";

// Types text in the box.
async function type(
  { canvas, userEvent }: PlayContext,
  text: string,
): Promise<void> {
  await userEvent.type(
    canvas.getByRole("textbox", { name: PASSAGES_COPY.addTask }),
    text,
  );
}

const meta = preview.meta({
  component: PassageAdd,
  args: {
    passage: TASKS,
    contents: TASK_PASSAGE_TASKS,
    fieldRef: createRef<HTMLInputElement>(),
    onSave: fn(() => Promise.resolve(true)),
    busy: false,
  },
});

export const Empty = meta.story({});

export const Typing = meta.story({
  play: (context: PlayContext): Promise<void> => type(context, "Call the bank"),
});

export const Refused = meta.story({
  play: async (context: PlayContext): Promise<void> => {
    await type(context, `${OPEN_TASK.text}{Enter}`);
    await expect(await context.canvas.findByRole("alert")).toHaveTextContent(
      `“${OPEN_TASK.text}” is already in this passage.`,
    );
  },
});

export const WeeklyCadence = meta.story({
  play: async ({ canvas, userEvent }: PlayContext): Promise<void> => {
    await userEvent.click(
      canvas.getByRole("button", {
        name: CADENCE_COPY.menu(CADENCE_COPY.choice(undefined)),
      }),
    );
    await userEvent.click(
      await screen.findByRole("menuitemradio", {
        name: CADENCE_COPY.repeat("weekly"),
      }),
    );
  },
});
