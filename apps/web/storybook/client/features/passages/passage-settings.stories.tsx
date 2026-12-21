import type { StoryContext } from "@storybook/nextjs-vite";
import { mocked } from "storybook/test";
import { readPassageSchedulesAction } from "@/actions/schedules/schedule-actions.ts";
import { PassageSettings } from "@/client/features/passages/passage-settings.tsx";
import type { MoveGrimoire } from "@/shared/contracts/passages/move-choices.ts";
import type { Passage } from "@/shared/contracts/passages/passage.ts";
import type { ZoteroPassage } from "@/shared/contracts/zotero/zotero-passage.ts";
import { GRIMOIRE_ID } from "@/shared/domain/ids.ts";
import { PASSAGE_ID } from "@/shared/domain/passages/passage.ts";
import {
  EVERY_DAY,
  FRIDAY,
  MONDAY,
} from "@/shared/domain/schedules/schedule-hours.ts";
import { PASSAGES_COPY } from "@/shared/presentation/copy/passages.ts";
import preview from "../../../../.storybook/preview.tsx";

const THESIS_GRIMOIRE_ID = GRIMOIRE_ID.parse(
  "00000000-0000-4000-8000-000000000401",
);
const LIFE_GRIMOIRE_ID = GRIMOIRE_ID.parse(
  "00000000-0000-4000-8000-000000000402",
);
const TASKS_PASSAGE: Passage = {
  id: PASSAGE_ID.parse("00000000-0000-4000-8000-000000000411"),
  name: "Tasks",
  type: "task",
  position: 0,
  version: 2,
};
const ESSAY_PASSAGE_ID = PASSAGE_ID.parse(
  "00000000-0000-4000-8000-000000000412",
);
const ZOTERO_PASSAGE: ZoteroPassage = {
  list: {
    id: PASSAGE_ID.parse("00000000-0000-4000-8000-000000000413"),
    name: "Primary Sources",
    type: "zotero-collection",
    position: 2,
    version: 1,
  },
  collectionName: "Early Modern Archives",
  checkmarkTag: "read",
  markable: true,
  checkmarksShown: true,
  syncedAt: new Date("2026-04-12T10:00:00Z"),
  unavailable: undefined,
  lastSync: {
    kind: "synced",
    at: "2026-04-12T10:00:00Z",
    sent: 1,
    notesSent: 0,
    skipped: [],
    waiting: 2,
  },
  references: [],
  pending: 2,
};

const MOVE_GRIMOIRES: readonly MoveGrimoire[] = [
  {
    id: THESIS_GRIMOIRE_ID,
    name: "Thesis",
    active: true,
    sharing: { kind: "private" },
    nextTaskNumber: 4,
    today: "2026-04-12",
    passages: [TASKS_PASSAGE],
  },
  {
    id: LIFE_GRIMOIRE_ID,
    name: "Life",
    active: true,
    sharing: { kind: "private" },
    nextTaskNumber: 2,
    today: "2026-04-12",
    passages: [],
  },
];

const meta = preview.meta({
  component: PassageSettings,
  parameters: {
    layout: "centered",
  },
});

export const ListPassage = meta.story({
  args: {
    questId: THESIS_GRIMOIRE_ID,
    list: TASKS_PASSAGE,
    quests: MOVE_GRIMOIRES,
    count: 5,
  },
});

// The settings open on the passage's schedules.
export const Schedules = meta.story({
  args: {
    questId: THESIS_GRIMOIRE_ID,
    list: TASKS_PASSAGE,
    quests: MOVE_GRIMOIRES,
    count: 5,
  },
  beforeEach: (): void => {
    mocked(readPassageSchedulesAction).mockResolvedValue({
      ok: true,
      schedules: [
        {
          id: "00000000-0000-4000-8000-000000000421",
          days: [MONDAY, FRIDAY],
          startMinute: 540,
          endMinute: 660,
          color: 0,
        },
        {
          id: "00000000-0000-4000-8000-000000000422",
          days: [...EVERY_DAY],
          startMinute: 1200,
          endMinute: 1260,
          color: 2,
        },
      ],
    });
  },
  play: async ({
    canvas,
    userEvent,
  }: Pick<StoryContext, "canvas" | "userEvent">): Promise<void> => {
    await userEvent.click(
      canvas.getByRole("button", { name: PASSAGES_COPY.settings }),
    );
  },
});

export const EssayPassage = meta.story({
  args: {
    essay: {
      questId: THESIS_GRIMOIRE_ID,
      essayId: ESSAY_PASSAGE_ID,
    },
    title: "Chapter Two Draft",
    wordGoal: 2500,
  },
});

export const ZoteroCollection = meta.story({
  args: {
    questId: THESIS_GRIMOIRE_ID,
    zotero: ZOTERO_PASSAGE,
  },
});
