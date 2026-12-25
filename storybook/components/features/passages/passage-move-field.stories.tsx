import { expect, screen } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import {
  MOVE_GRIMOIRES,
  TASKS,
  THESIS_ID,
} from "#storybook/shared/passages.ts";
import type { PlayContext } from "#storybook/shared/play-open.ts";
import { PassageMoveField } from "@/components/features/passages/passage-move-field.tsx";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";

const TASK_COUNT = 3;

// The grimoire a passage is in, which its settings can change.
const meta = preview.meta({
  component: PassageMoveField,
  args: {
    grimoireId: THESIS_ID,
    passage: TASKS,
    grimoires: MOVE_GRIMOIRES,
    count: TASK_COUNT,
  },
});

export const SameGrimoire = meta.story({});

export const AnotherGrimoire = meta.story({
  play: async ({ canvas, userEvent }: PlayContext): Promise<void> => {
    await userEvent.click(
      canvas.getByRole("combobox", { name: PASSAGES_COPY.fields.grimoire }),
    );
    await userEvent.click(await screen.findByRole("option", { name: "Life" }));
    await expect(
      canvas.getByText("Tasks and its 3 tasks will leave Thesis for Life."),
    ).toBeVisible();
  },
});
