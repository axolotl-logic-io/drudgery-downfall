import type { StoryContext } from "@storybook/nextjs-vite";
import { expect, fn } from "storybook/test";
import { PinnedZoteroReferences } from "@/components/features/zotero/pinned-zotero-references.tsx";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";
import preview from "../../../../.storybook/preview.tsx";
import { POPULATED_ZOTERO, QUEST_ID } from "../../../fixtures/zotero.ts";

const { list, references }: typeof POPULATED_ZOTERO = POPULATED_ZOTERO;

// A Zotero List pinned to its grimoire's overview.
const meta = preview.meta({
  component: PinnedZoteroReferences,
  tags: ["autodocs"],
  args: {
    list,
    references,
    href: grimoirePath(QUEST_ID, list.id),
    onPin: fn(),
  },
});

export const Pinned = meta.story({});

export const BuriedShown = meta.story({
  play: async ({
    canvas,
    userEvent,
  }: Pick<StoryContext, "canvas" | "userEvent">): Promise<void> => {
    await userEvent.click(
      canvas.getByRole("button", {
        name: GRIMOIRE_OVERVIEW_COPY.pinned.buried(1),
      }),
    );
    await expect(
      canvas.getByRole("list", { name: ZOTERO_COPY.list.buried }),
    ).toBeVisible();
  },
});

export const Empty = meta.story({ args: { references: [] } });
