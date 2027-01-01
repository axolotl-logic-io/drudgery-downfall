import { screen, within } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import type { PlayContext } from "#storybook/shared/play-open.ts";
import { newPassageKindName } from "#tests/shared/parts/new-passage/names.ts";
import { t } from "#tests/shared/site-text.ts";
import { GOAL_ID } from "@/domain/shared/ids.ts";
import { NewPassageDialog } from "@/web/features/goals/new-passage-dialog.tsx";

const meta = preview.meta({
  component: NewPassageDialog,
  parameters: {
    layout: "centered",
  },
  args: {
    goalId: GOAL_ID.parse("00000000-0000-4000-8000-000000000501"),
    zotero: undefined,
  },
});

export const NewEssay = meta.story({
  play: async ({ canvas, userEvent }: PlayContext): Promise<void> => {
    await userEvent.click(
      canvas.getByRole("button", {
        name: t("goalOverview.allPassages.newPassage"),
      }),
    );
    const kind = within(
      await screen.findByRole("dialog", {
        name: t("goalOverview.newPassage.title"),
      }),
    );
    await userEvent.click(
      kind.getByRole("radio", {
        name: newPassageKindName("essay"),
      }),
    );
    await userEvent.click(kind.getByRole("button", { name: t("goalOverview.newPassage.next") }));
    const details = within(
      await screen.findByRole("dialog", {
        name: t("goalOverview.newPassage.titleOf", {
          kind: t("passages.kinds.essay"),
        }),
      }),
    );
    await userEvent.type(
      details.getByRole("textbox", { name: t("essay.title") }),
      "Chapter Three Draft",
    );
  },
});
