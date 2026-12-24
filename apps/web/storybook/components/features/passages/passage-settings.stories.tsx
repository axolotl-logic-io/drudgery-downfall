import { mocked } from "storybook/test";
import { readPassageSchedulesAction } from "@/actions/features/schedules/schedule-actions.ts";
import { PassageSettings } from "@/components/features/passages/passage-settings.tsx";
import preview from "../../../../.storybook/preview.tsx";
import { ADDRESS } from "../../../shared/essays.ts";
import { MOVE_GRIMOIRES, TASKS, THESIS_ID } from "../../../shared/passages.ts";
import { playOpen } from "../../../shared/play-open.ts";
import { SCHEDULES } from "../../../shared/schedules.ts";
import { GRIMOIRE, POPULATED_ZOTERO } from "../../../shared/zotero.ts";

const meta = preview.meta({
  component: PassageSettings,
  parameters: {
    layout: "centered",
  },
  beforeEach: (): void => {
    mocked(readPassageSchedulesAction).mockResolvedValue({
      kind: "saved",
      schedules: [],
    });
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

// The settings open on the passage's schedules.
export const Schedules = meta.story({
  args: {
    grimoireId: THESIS_ID,
    passage: TASKS,
    grimoires: MOVE_GRIMOIRES,
    count: 5,
  },
  beforeEach: (): void => {
    mocked(readPassageSchedulesAction).mockResolvedValue({
      kind: "saved",
      schedules: SCHEDULES,
    });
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
