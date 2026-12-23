import type { StoryContext } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { GrimoiresBrowse } from "@/components/features/grimoires/grimoires-browse.tsx";
import { GRIMOIRES_PAGE_COPY } from "@/copy/features/grimoires/grimoires-page.ts";
import preview from "../../../../.storybook/preview.tsx";
import { ENTRIES } from "../../../fixtures/grimoire-entries.ts";
import { FOLIOS, PINS } from "../../../fixtures/grimoire-folios.ts";

// The Grimoires page without a search: the pinned grimoires, then all of
// them.
const meta = preview.meta({
  component: GrimoiresBrowse,
  tags: ["autodocs"],
  args: {
    entries: ENTRIES,
    savedPins: PINS,
    folios: FOLIOS,
    preparingLife: false,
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
    await expect(
      canvas.getByRole("link", { name: "Old Drafts" }),
    ).toBeVisible();
  },
});

export const PreparingLife = meta.story({
  args: { entries: [], savedPins: [], folios: [], preparingLife: true },
});
