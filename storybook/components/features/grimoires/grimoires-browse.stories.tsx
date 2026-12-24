import type { StoryContext } from "@storybook/nextjs-vite";
import preview from "#.storybook/preview.tsx";
import { ENTRIES } from "#storybook/shared/grimoire-entries.ts";
import { FOLIOS, PINS } from "#storybook/shared/grimoire-folios.ts";
import { GrimoiresBrowse } from "@/components/features/grimoires/grimoires-browse.tsx";
import { GRIMOIRES_PAGE_COPY } from "@/copy/features/grimoires/grimoires-page.ts";

// The Grimoires page without a search: the pinned grimoires, then all of
// them.
const meta = preview.meta({
  component: GrimoiresBrowse,
  args: {
    entries: ENTRIES,
    savedPins: PINS,
    folios: FOLIOS,
  },
});

export const Pinned = meta.story({});

export const NothingPinned = meta.story({ args: { savedPins: [] } });

export const WithDeleted = meta.story({
  play: async ({
    canvas,
    userEvent,
  }: Pick<StoryContext, "canvas" | "userEvent">): Promise<void> => {
    await userEvent.click(
      canvas.getByRole("button", { name: GRIMOIRES_PAGE_COPY.showDeleted }),
    );
    await canvas.findByRole("button", {
      name: GRIMOIRES_PAGE_COPY.hideDeleted,
    });
  },
});
