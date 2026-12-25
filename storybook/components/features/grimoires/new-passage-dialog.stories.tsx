import { screen, within } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import type { PlayContext } from "#storybook/shared/play-open.ts";
import { t } from "#tests/shared/site-text.ts";
import { NewPassageDialog } from "@/components/features/grimoires/new-passage-dialog.tsx";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";

const meta = preview.meta({
  component: NewPassageDialog,
  parameters: {
    layout: "centered",
  },
  args: {
    grimoireId: GRIMOIRE_ID.parse("00000000-0000-4000-8000-000000000501"),
    zotero: undefined,
  },
});

export const NewTaskPassage = meta.story({
  play: async ({ canvas, userEvent }: PlayContext): Promise<void> => {
    await userEvent.click(
      canvas.getByRole("button", {
        name: t("grimoireOverview.allPassages.newPassage"),
      }),
    );
    const kind = within(
      await screen.findByRole("dialog", {
        name: t("grimoireOverview.newPassage.title"),
      }),
    );
    await userEvent.click(
      kind.getByRole("radio", {
        name: `${t("passages.kinds.task")} ${t("grimoireOverview.newPassage.tiles.task")}`,
      }),
    );
    await userEvent.click(
      kind.getByRole("button", { name: t("grimoireOverview.newPassage.next") }),
    );
    const details = within(
      await screen.findByRole("dialog", {
        name: t("grimoireOverview.newPassage.titleOf", {
          kind: t("passages.kinds.task"),
        }),
      }),
    );
    await userEvent.type(
      details.getByRole("textbox", { name: t("passages.fields.name") }),
      "Chores",
    );
  },
});
