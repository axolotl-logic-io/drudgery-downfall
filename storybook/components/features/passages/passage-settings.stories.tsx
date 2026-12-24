import preview from "#.storybook/preview.tsx";
import { ADDRESS } from "#storybook/shared/essays.ts";
import {
  MOVE_GRIMOIRES,
  TASKS,
  THESIS_ID,
} from "#storybook/shared/passages.ts";
import { playOpen } from "#storybook/shared/play-open.ts";
import { GRIMOIRE, POPULATED_ZOTERO } from "#storybook/shared/zotero.ts";
import { PassageSettings } from "@/components/features/passages/passage-settings.tsx";

const meta = preview.meta({
  component: PassageSettings,
  parameters: {
    layout: "centered",
  },
});

export const ListPassage = meta.story({
  args: {
    grimoireId: THESIS_ID,
    passage: TASKS,
    grimoires: MOVE_GRIMOIRES,
    count: 5,
  },
  play: playOpen("dialog"),
});

export const EssayPassage = meta.story({
  args: {
    essay: ADDRESS,
    title: "Chapter Two Draft",
    wordGoal: 2500,
  },
  play: playOpen("dialog"),
});

export const ZoteroList = meta.story({
  args: {
    grimoireId: GRIMOIRE,
    zotero: POPULATED_ZOTERO,
  },
  play: playOpen("dialog"),
});
