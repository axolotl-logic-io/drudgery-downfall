import { createRef } from "react";
import { expect, fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import { OPEN_TASK, TASK_PASSAGE_TASKS, TASKS } from "#storybook/shared/passages.ts";
import type { PlayContext } from "#storybook/shared/play-open.ts";
import { t } from "#tests/shared/site-text.ts";
import { PassageAdd } from "@/web/features/passages/passage-add.tsx";

async function type({ canvas, userEvent }: PlayContext, text: string): Promise<void> {
  await userEvent.type(canvas.getByRole("textbox", { name: t("taskWords.addTask") }), text);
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
      t("goalOverview.adder.already", {
        text: OPEN_TASK.text,
        checkedOff: "false",
      }),
    );
  },
});
