import { ActivityEditor } from "@/client/features/activities/activity-editor.tsx";
import type { Activity } from "@/shared/contracts/activities.ts";
import preview from "../../../.storybook/preview.tsx";

const TODAY = "2026-12-19";

const CHOICES = [
  {
    id: "passage-life-tasks",
    name: "Tasks",
    grimoire: "Life",
    tasks: [
      { id: "task-water", text: "Water the conservatory ferns" },
      { id: "task-walk", text: "Evening walk around the park" },
    ],
  },
  {
    id: "passage-thesis-tasks",
    name: "Drafting",
    grimoire: "Botanical Field Guide",
    tasks: [
      { id: "task-outline", text: "Revise chapter two introduction" },
      { id: "task-citations", text: "Verify herbarium plate citations" },
    ],
  },
] as const;

const MONDAY = 1;
const WEDNESDAY = 3;
const FRIDAY = 5;
const SATURDAY = 6;

const EXISTING_ACTIVITY: Activity = {
  id: "activity-writing",
  name: "Morning Dissertation Drafting",
  start: "2026-12-01",
  end: "2026-12-31",
  days: [MONDAY, WEDNESDAY, FRIDAY, SATURDAY],
  color: 1,
  passageIds: ["passage-thesis-tasks"],
  taskIds: ["task-water"],
};

const meta = preview.meta({
  title: "Features/Activities/Activity Editor",
  component: ActivityEditor,
  tags: ["autodocs"],
  args: {
    today: TODAY,
    choices: CHOICES,
    nextColor: 0,
  },
});

export const NewActivity = meta.story({
  args: {
    activity: undefined,
  },
});

export const EditActivity = meta.story({
  args: {
    activity: EXISTING_ACTIVITY,
  },
});
