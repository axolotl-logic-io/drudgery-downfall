import type { StoryContext } from "@storybook/nextjs-vite";
import { expect, screen } from "storybook/test";
import { PassageSettingsRemove } from "@/components/features/passages/passage-settings-remove.tsx";
import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";
import preview from "../../../../.storybook/preview.tsx";
import { ADDRESS } from "../../../fixtures/essays.ts";
import { POPULATED_ZOTERO, QUEST_ID } from "../../../fixtures/zotero.ts";

// The settings that remove an essay or a Zotero List. A list of tasks or
// tallies has none.
const meta = preview.meta({
  component: PassageSettingsRemove,
  tags: ["autodocs"],
  args: {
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
  args: {
    settings: {
      questId: QUEST_ID,
      zotero: { ...POPULATED_ZOTERO, pending: 0 },
    },
  },
});

export const ZoteroListWithChanges = meta.story({
  args: { settings: { questId: QUEST_ID, zotero: POPULATED_ZOTERO } },
});

export const ConfirmDiscard = meta.story({
  args: { settings: { questId: QUEST_ID, zotero: POPULATED_ZOTERO } },
  play: async ({
    canvas,
    userEvent,
  }: Pick<StoryContext, "canvas" | "userEvent">): Promise<void> => {
    await userEvent.click(
      canvas.getByRole("button", { name: ZOTERO_COPY.settings.discard }),
    );
    await expect(await screen.findByRole("alertdialog")).toHaveTextContent(
      ZOTERO_COPY.settings.discardConfirm.description,
    );
  },
});
