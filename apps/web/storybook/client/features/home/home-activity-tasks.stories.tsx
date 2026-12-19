import { HomeActivityTasks } from "@/client/features/home/home-activity-tasks.tsx";
import { GRIMOIRE_ID } from "@/shared/domain/ids.ts";
import { PASSAGE_ID } from "@/shared/domain/passages/passage.ts";
import { SPELL_ID } from "@/shared/domain/passages/spell.ts";
import preview from "../../../../.storybook/preview.tsx";

const THESIS_ID = GRIMOIRE_ID.parse("00000000-0000-4000-8000-000000000621");
const LIFE_ID = GRIMOIRE_ID.parse("00000000-0000-4000-8000-000000000622");
const THESIS_TASKS_ID = PASSAGE_ID.parse(
  "00000000-0000-4000-8000-000000000631",
);
const LIFE_TASKS_ID = PASSAGE_ID.parse("00000000-0000-4000-8000-000000000632");

const meta = preview.meta({
  title: "Features/Home/Home Activity Tasks",
  component: HomeActivityTasks,
  parameters: {
    layout: "padded",
  },
  args: {
    date: "2026-04-12",
  },
});

export const ActiveToday = meta.story({
  args: {
    activities: [
      {
        id: "activity-writing",
        name: "Deep writing",
        color: 0,
        startMinute: 480,
        endMinute: 720,
        tasks: [
          {
            id: SPELL_ID.parse("00000000-0000-4000-8000-000000000641"),
            text: "Draft transition between sections two and three",
            checkedOff: false,
            passage: "Tasks",
            grimoire: "Thesis",
            questId: THESIS_ID,
            listId: THESIS_TASKS_ID,
          },
          {
            id: SPELL_ID.parse("00000000-0000-4000-8000-000000000642"),
            text: "Write 300 words before noon",
            checkedOff: true,
            passage: "Tasks",
            grimoire: "Thesis",
            questId: THESIS_ID,
            listId: THESIS_TASKS_ID,
          },
        ],
      },
      {
        id: "activity-errands",
        name: "Household",
        color: 1,
        startMinute: 720,
        endMinute: 1200,
        tasks: [
          {
            id: SPELL_ID.parse("00000000-0000-4000-8000-000000000643"),
            text: "Return interlibrary loan books",
            checkedOff: false,
            passage: "Errands",
            grimoire: "Life",
            questId: LIFE_ID,
            listId: LIFE_TASKS_ID,
          },
        ],
      },
    ],
  },
});

export const ActivitiesWithoutTasks = meta.story({
  args: {
    activities: [
      {
        id: "activity-reading",
        name: "Quiet reading",
        color: 2,
        startMinute: 1200,
        endMinute: 1439,
        tasks: [],
      },
    ],
  },
});

export const NothingScheduled = meta.story({
  args: {
    activities: [],
  },
});
