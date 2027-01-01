import type { GoalListEntry } from "@/domain/features/goals/goal-list.ts";
import { GOAL_ID } from "@/domain/shared/ids.ts";
import { LIFE_ID, THESIS_ID } from "./passages.ts";

const SEMINAR_ID = GOAL_ID.parse("00000000-0000-4000-8000-000000000703");
const ARCHIVE_ID = GOAL_ID.parse("00000000-0000-4000-8000-000000000704");
const PIANO_ID = GOAL_ID.parse("00000000-0000-4000-8000-000000000705");
const CREATED_AT = new Date("2026-03-01T12:00:00Z");

const LIFE_ENTRY: GoalListEntry = {
  goal: {
    id: LIFE_ID,
    name: "Life",
    motivation: "A calm home gives me time for the rest.",
    createdAt: CREATED_AT,
    status: "active",
    sharing: { kind: "private" },
  },
  lastActive: new Date("2026-04-12T08:00:00Z"),
  openTasks: 1,
  habitCount: 2,
  activity: "Today",
  resting: false,
};

const THESIS_ENTRY: GoalListEntry = {
  goal: {
    id: THESIS_ID,
    name: "Thesis",
    motivation: "Finish my degree this year.",
    createdAt: CREATED_AT,
    status: "active",
    sharing: { kind: "shared" },
  },
  lastActive: new Date("2026-04-11T19:00:00Z"),
  openTasks: 2,
  habitCount: 4,
  activity: "Yesterday",
  resting: false,
};

const ENTRIES: readonly GoalListEntry[] = [
  LIFE_ENTRY,
  THESIS_ENTRY,
  {
    goal: {
      id: SEMINAR_ID,
      name: "Autumn Seminar",
      createdAt: new Date("2025-11-01T12:00:00Z"),
      status: "active",
      sharing: { kind: "joined", owner: "Ada Lovelace" },
    },
    lastActive: new Date("2026-01-14T12:00:00Z"),
    openTasks: 0,
    habitCount: 3,
    activity: "3 months ago",
    resting: true,
  },
  {
    goal: {
      id: PIANO_ID,
      name: "Learn Piano",
      motivation: "Play for my friends.",
      createdAt: new Date("2025-10-01T12:00:00Z"),
      status: "postponed",
      sharing: { kind: "private" },
    },
    lastActive: new Date("2026-01-10T12:00:00Z"),
    openTasks: 2,
    habitCount: 1,
    activity: "3 months ago",
    resting: true,
  },
  {
    goal: {
      id: ARCHIVE_ID,
      name: "Old Drafts",
      createdAt: new Date("2025-06-01T12:00:00Z"),
      status: "deleted",
      sharing: { kind: "private" },
    },
    lastActive: new Date("2025-09-10T12:00:00Z"),
    openTasks: 0,
    habitCount: 1,
    activity: "7 months ago",
    resting: true,
  },
];

export { CREATED_AT, ENTRIES, LIFE_ENTRY, THESIS_ENTRY };
