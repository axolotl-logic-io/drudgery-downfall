import preview from "#.storybook/preview.tsx";
import { ENTRIES } from "#storybook/shared/grimoire-entries.ts";
import { FOLIOS, GRIMOIRE_PINS } from "#storybook/shared/grimoire-folios.ts";
import type { PlayContext } from "#storybook/shared/play-open.ts";
import { t } from "#tests/shared/site-text.ts";
import { GrimoiresBrowse } from "@/components/features/grimoires/grimoires-browse.tsx";

const meta = preview.meta({
  component: GrimoiresBrowse,
  args: {
    entries: ENTRIES,
    savedPins: GRIMOIRE_PINS,
    folios: FOLIOS,
  },
});

export const Pinned = meta.story({});

export const NothingPinned = meta.story({ args: { savedPins: [] } });

export const WithDeleted = meta.story({
  play: async ({ canvas, userEvent }: PlayContext): Promise<void> => {
    await userEvent.click(
      canvas.getByRole("button", { name: t("grimoiresPage.showDeleted") }),
    );
    await canvas.findByRole("button", {
      name: t("grimoiresPage.hideDeleted"),
    });
  },
});
