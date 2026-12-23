import type { StoryContext } from "@storybook/nextjs-vite";
import { expect, fn, screen } from "storybook/test";
import { PassageSettingsRemove } from "@/components/features/passages/passage-settings-remove.tsx";
import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";
import preview from "../../../../.storybook/preview.tsx";
import { ADDRESS } from "../../../fixtures/essays.ts";
import { GRIMOIRE, POPULATED_ZOTERO } from "../../../fixtures/zotero.ts";

// The settings that remove an essay or a Zotero List. A passage of tasks or
// tallies has none.
const meta = preview.meta({
  component: PassageSettingsRemove,
  args: {
    onBusy: fn(),
    settings: { essay: ADDRESS, title: "Chapter Two Draft", wordGoal: 2500 },
  },
});

export const Essay = meta.story({});

export const ConfirmEssay = meta.story({
  play: async ({
    canvas,
    userEvent,
  }: Pick<StoryContext, "canvas" | "userEvent">): Promise<void> => {
    await userEvent.click(
      canvas.getByRole("button", { name: ESSAY_COPY.removeEssay }),
    );
    await expect(await screen.findByRole("alertdialog")).toHaveTextContent(
      ESSAY_COPY.removeConfirm,
    );
  },
});

export const ZoteroList = meta.story({
  args: { settings: { grimoireId: GRIMOIRE, zotero: POPULATED_ZOTERO } },
});

export const ConfirmZoteroList = meta.story({
  args: { settings: { grimoireId: GRIMOIRE, zotero: POPULATED_ZOTERO } },
  play: async ({
    canvas,
    userEvent,
  }: Pick<StoryContext, "canvas" | "userEvent">): Promise<void> => {
    await userEvent.click(
      canvas.getByRole("button", { name: ZOTERO_COPY.settings.remove }),
    );
    await expect(await screen.findByRole("alertdialog")).toHaveTextContent(
      ZOTERO_COPY.settings.removeConfirm.description,
    );
  },
});
