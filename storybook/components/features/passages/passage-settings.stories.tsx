import { screen } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import { ADDRESS } from "#storybook/shared/essays.ts";
import { LIFE_ID, SECTION_TWO, THESIS_ID } from "#storybook/shared/passages.ts";
import { type PlayContext, playOpen } from "#storybook/shared/play-open.ts";
import { GOAL, POPULATED_ZOTERO } from "#storybook/shared/zotero.ts";
import { t } from "#tests/shared/site-text.ts";
import { PassageSettings } from "@/web/features/passages/passage-settings.tsx";
import type { MoveSettings } from "@/web/features/passages/passage-settings-contract.ts";

const PLACES: MoveSettings = {
  goalName: "Thesis",
  destinations: [{ id: LIFE_ID, name: "Life", sharing: { kind: "private" } }],
};

const meta = preview.meta({
  component: PassageSettings,
  parameters: {
    layout: "centered",
  },
});

export const Labels = meta.story({
  args: {
    goalId: THESIS_ID,
    labels: [SECTION_TWO],
  },
  play: playOpen("dialog"),
});

export const Essay = meta.story({
  args: {
    essay: ADDRESS,
    title: "Chapter Two Draft",
    wordGoal: 2500,
    workDays: [1, 3, 5],
    ...PLACES,
  },
  play: playOpen("dialog"),
});

export const ZoteroList = meta.story({
  args: {
    goalId: GOAL,
    zotero: POPULATED_ZOTERO,
    ...PLACES,
  },
  play: playOpen("dialog"),
});

export const MoveToAnotherGoal = meta.story({
  args: {
    essay: ADDRESS,
    title: "Chapter Two Draft",
    wordGoal: null,
    workDays: [],
    ...PLACES,
  },
  play: async (context: PlayContext): Promise<void> => {
    await playOpen("dialog")(context);
    await context.userEvent.click(await screen.findByRole("button", { name: t("partMove.open") }));
    await screen.findByRole("dialog", { name: t("partMove.title") });
  },
});
