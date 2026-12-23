import type { GrimoireListEntry } from "@/domain/features/grimoires/grimoire-list.ts";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";
import { THESIS_ID } from "./passages.ts";

// Shared data for the stories of the Grimoires page and its table.

const LIFE_ID = GRIMOIRE_ID.parse("00000000-0000-4000-8000-000000000701");
const SEMINAR_ID = GRIMOIRE_ID.parse("00000000-0000-4000-8000-000000000703");
const ARCHIVE_ID = GRIMOIRE_ID.parse("00000000-0000-4000-8000-000000000704");
const CREATED_AT = new Date("2026-03-01T12:00:00Z");

const ENTRIES: readonly GrimoireListEntry[] = [
  {
    quest: {
      id: LIFE_ID,
      name: "Life",
      createdAt: CREATED_AT,
      status: "active",
      life: true,
      sharing: { kind: "private" },
    },
    lastActive: new Date("2026-04-12T08:00:00Z"),
    openTasks: 1,
    passageCount: 2,
    activity: "Today",
    resting: false,
  },
  {
    quest: {
      id: THESIS_ID,
      name: "Thesis",
      createdAt: CREATED_AT,
      status: "active",
      life: false,
      sharing: { kind: "shared" },
    },
    lastActive: new Date("2026-04-11T19:00:00Z"),
    openTasks: 2,
    passageCount: 4,
    activity: "Yesterday",
    resting: false,
  },
  {
    quest: {
      id: SEMINAR_ID,
      name: "Autumn Seminar",
      createdAt: new Date("2025-11-01T12:00:00Z"),
      status: "active",
      life: false,
      sharing: { kind: "joined", owner: "Ada Lovelace" },
    },
    lastActive: new Date("2026-01-14T12:00:00Z"),
    openTasks: 0,
    passageCount: 3,
    activity: "3 months ago",
    resting: true,
  },
  {
    quest: {
      id: ARCHIVE_ID,
      name: "Old Drafts",
      createdAt: new Date("2025-06-01T12:00:00Z"),
      status: "deleted",
      life: false,
      sharing: { kind: "private" },
    },
    lastActive: new Date("2025-09-10T12:00:00Z"),
    openTasks: 0,
    passageCount: 1,
    activity: "7 months ago",
    resting: true,
  },
];

export { CREATED_AT, ENTRIES, LIFE_ID };
