import { ActivitySchedule } from "@/client/features/activities/activity-schedule.tsx";
import type { Activity } from "@/shared/contracts/activities.ts";
import preview from "../../../.storybook/preview.tsx";

const TODAY = "2026-12-19";

const SUNDAY = 0;
const MONDAY = 1;
const TUESDAY = 2;
const WEDNESDAY = 3;
const THURSDAY = 4;
const FRIDAY = 5;
const SATURDAY = 6;

const ACTIVITIES: readonly Activity[] = [
  {
    id: "activity-writing",
    name: "Morning Dissertation Drafting",
    start: "2026-12-01",
    end: "2026-12-31",
    days: [MONDAY, TUESDAY, WEDNESDAY, THURSDAY, FRIDAY, SATURDAY],
    color: 0,
    passageIds: ["passage-chapter-two"],
    taskIds: ["task-outline", "task-citations"],
  },
  {
    id: "activity-archive",
    name: "Archive Reading Session",
    start: "2026-12-14",
    end: "2026-12-28",
    days: [SUNDAY, WEDNESDAY, SATURDAY],
    color: 1,
    passageIds: [],
    taskIds: ["task-zotero-notes"],
  },
  {
    id: "activity-upkeep",
    name: "Sunday Studio Reset",
    start: "2026-12-01",
    end: "2027-01-31",
    days: [SUNDAY],
    color: 2,
    passageIds: ["passage-life-tasks"],
    taskIds: [],
  },
];

const meta = preview.meta({
  title: "Features/Activities/Activity Schedule",
  component: ActivitySchedule,
  tags: ["autodocs"],
  args: {
    today: TODAY,
  },
});

export const Scheduled = meta.story({
  args: {
    activities: ACTIVITIES,
  },
});

export const Empty = meta.story({
  args: {
    activities: [],
  },
});
