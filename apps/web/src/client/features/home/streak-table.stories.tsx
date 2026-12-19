import { StreakTable } from "@/client/features/home/streak-table.tsx";
import type { StreakGrimoire } from "@/shared/contracts/streaks/streak-grimoire.ts";
import type { StreakTaskPassages } from "@/shared/contracts/streaks/streak-task-passages.ts";
import { GRIMOIRE_ID } from "@/shared/domain/ids.ts";
import { PASSAGE_ID } from "@/shared/domain/passages/passage.ts";
import preview from "../../../../.storybook/preview.tsx";

const THESIS_ID = GRIMOIRE_ID.parse("00000000-0000-4000-8000-000000000601");
const LIFE_ID = GRIMOIRE_ID.parse("00000000-0000-4000-8000-000000000602");
const THESIS_TASKS_ID = PASSAGE_ID.parse(
  "00000000-0000-4000-8000-000000000611",
);
const LIFE_TASKS_ID = PASSAGE_ID.parse("00000000-0000-4000-8000-000000000612");
const TODAY = "2026-04-12";
const STARTED = new Date("2026-01-10T12:00:00Z");

const STREAK_GRIMOIRES: readonly StreakGrimoire[] = [
  {
    quest: { id: THESIS_ID, name: "Thesis" },
    history: {
      today: TODAY,
      timeZone: "America/New_York",
      checkOffs: [
        {
          number: 1,
          dates: [
            "2026-04-06",
            "2026-04-07",
            "2026-04-08",
            "2026-04-10",
            "2026-04-11",
            TODAY,
          ],
        },
        {
          number: 2,
          dates: ["2026-03-16", "2026-03-23", "2026-03-30", "2026-04-06"],
        },
        {
          number: 3,
          dates: ["2026-02-05", "2026-03-04", "2026-04-03"],
        },
      ],
    },
    tasks: [
      {
        number: 1,
        text: "Draft 300 words",
        cadence: "daily",
        done: true,
        createdAt: STARTED,
      },
      {
        number: 2,
        text: "Send weekly progress note",
        cadence: "weekly",
        done: false,
        createdAt: STARTED,
      },
      {
        number: 3,
        text: "Back up Zotero library",
        cadence: "monthly",
        done: true,
        createdAt: STARTED,
      },
    ],
  },
  {
    quest: { id: LIFE_ID, name: "Life" },
    history: {
      today: TODAY,
      timeZone: "America/New_York",
      checkOffs: [
        {
          number: 1,
          dates: ["2026-04-07", "2026-04-08", "2026-04-09", "2026-04-11"],
        },
      ],
    },
    tasks: [
      {
        number: 1,
        text: "Morning walk",
        cadence: "daily",
        done: false,
        createdAt: STARTED,
      },
    ],
  },
];

const TASK_PASSAGES: StreakTaskPassages = {
  choices: [
    {
      questId: THESIS_ID,
      grimoireName: "Thesis",
      id: THESIS_TASKS_ID,
      name: "Tasks",
    },
    {
      questId: LIFE_ID,
      grimoireName: "Life",
      id: LIFE_TASKS_ID,
      name: "Daily Routines",
    },
  ],
  defaults: {
    daily: THESIS_TASKS_ID,
    weekly: THESIS_TASKS_ID,
    monthly: THESIS_TASKS_ID,
  },
};

const meta = preview.meta({
  title: "Features/Home/Streak Table",
  component: StreakTable,
  parameters: {
    layout: "padded",
  },
  args: {
    quests: STREAK_GRIMOIRES,
    taskPassages: TASK_PASSAGES,
  },
});

export const Daily = meta.story({
  args: {
    cadence: "daily",
  },
});

export const Weekly = meta.story({
  args: {
    cadence: "weekly",
  },
});

export const Monthly = meta.story({
  args: {
    cadence: "monthly",
  },
});

export const Empty = meta.story({
  args: {
    cadence: "daily",
    quests: [],
  },
});
