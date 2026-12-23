import type { StoryContext } from "@storybook/nextjs-vite";
import { screen, within } from "storybook/test";
import { NewPassageDialog } from "@/components/features/grimoires/new-passage-dialog.tsx";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";
import preview from "../../../../.storybook/preview.tsx";

const COPY: typeof GRIMOIRE_OVERVIEW_COPY.newPassage =
  GRIMOIRE_OVERVIEW_COPY.newPassage;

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
  play: async ({
    canvas,
    userEvent,
  }: Pick<StoryContext, "canvas" | "userEvent">): Promise<void> => {
    await userEvent.click(
      canvas.getByRole("button", {
        name: GRIMOIRE_OVERVIEW_COPY.allPassages.newPassage,
      }),
    );
    const kind = within(
      await screen.findByRole("dialog", { name: COPY.title }),
    );
    await userEvent.click(
      kind.getByRole("radio", {
        name: `${PASSAGES_COPY.kinds.task} ${COPY.tiles("task")}`,
      }),
    );
    await userEvent.click(kind.getByRole("button", { name: COPY.next }));
    const details = within(
      await screen.findByRole("dialog", { name: COPY.titleOf("task") }),
    );
    await userEvent.type(
      details.getByRole("textbox", { name: PASSAGES_COPY.fields.name }),
      "Chores",
    );
  },
});
