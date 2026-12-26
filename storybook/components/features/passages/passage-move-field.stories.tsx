import { expect, screen } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import {
  MOVE_GRIMOIRES,
  TASKS,
  THESIS_ID,
} from "#storybook/shared/passages.ts";
import type { PlayContext } from "#storybook/shared/play-open.ts";
import { t } from "#tests/shared/site-text.ts";
import { PassageMoveField } from "@/client/features/passages/passage-move-field.tsx";

const TASK_COUNT = 3;

const meta = preview.meta({
  component: PassageMoveField,
  args: {
    grimoireId: THESIS_ID,
    passage: TASKS,
    grimoires: MOVE_GRIMOIRES,
    count: TASK_COUNT,
  },
});

export const AnotherGrimoire = meta.story({
  play: async ({ canvas, userEvent }: PlayContext): Promise<void> => {
    await userEvent.click(
      canvas.getByRole("combobox", { name: t("passages.fields.grimoire") }),
    );
    await userEvent.click(await screen.findByRole("option", { name: "Life" }));
    await expect(
      canvas.getByText(
        t("taskWords.passageLeaves", {
          name: "Tasks",
          count: TASK_COUNT,
          from: "Thesis",
          to: "Life",
        }),
      ),
    ).toBeVisible();
  },
});
