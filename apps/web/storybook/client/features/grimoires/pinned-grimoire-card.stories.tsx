import { fn } from "storybook/test";
import { PinnedGrimoireCard } from "@/client/features/grimoires/pinned-grimoire-card.tsx";
import type { Passage } from "@/shared/contracts/passages/passage.ts";
import type { Task } from "@/shared/contracts/passages/task.ts";
import type { GrimoireListEntry } from "@/shared/domain/grimoires/grimoire-list.ts";
import { GRIMOIRE_ID } from "@/shared/domain/ids.ts";
import { PASSAGE_ID } from "@/shared/domain/passages/passage.ts";
import { TASK_ID } from "@/shared/domain/passages/task.ts";
import type { GrimoireFolio } from "@/shared/presentation/grimoires/grimoire-folios.ts";
import { grimoirePath } from "@/shared/presentation/grimoires/grimoire-path.ts";
import type { PassageSummary } from "@/shared/presentation/passages/passage-summary.ts";
import preview from "../../../../.storybook/preview.tsx";

const THESIS_ID = GRIMOIRE_ID.parse("00000000-0000-4000-8000-000000000751");
const LIFE_ID = GRIMOIRE_ID.parse("00000000-0000-4000-8000-000000000752");
const CREATED_AT = new Date("2026-03-10T10:00:00Z");

const TASKS_PASSAGE: Passage = {
  id: PASSAGE_ID.parse("00000000-0000-4000-8000-000000000761"),
  name: "Tasks",
  type: "task",
  position: 0,
  version: 3,
};

const READING_PASSAGE: Passage = {
  id: PASSAGE_ID.parse("00000000-0000-4000-8000-000000000762"),
  name: "Reading",
  type: "task",
  position: 1,
  version: 1,
};

const TASK_PASSAGE_TASKS: readonly Task[] = [
  {
    id: TASK_ID.parse("00000000-0000-4000-8000-000000000771"),
    text: "Tighten chapter two conclusion",
    taskNumber: 1,
    checkedOff: false,
    recurring: false,
    cadence: "daily",
    createdAt: CREATED_AT,
  },
  {
    id: TASK_ID.parse("00000000-0000-4000-8000-000000000772"),
    text: "Write 300 words daily",
    taskNumber: 2,
    checkedOff: false,
    recurring: true,
    cadence: "daily",
    createdAt: CREATED_AT,
  },
];

const READING_TASKS: readonly Task[] = [
  {
    id: TASK_ID.parse("00000000-0000-4000-8000-000000000773"),
    text: "Read the seminar response papers",
    taskNumber: 3,
    checkedOff: false,
    recurring: false,
    cadence: "daily",
    createdAt: CREATED_AT,
  },
];

const THESIS_TASKS_SUMMARY: PassageSummary = {
  list: TASKS_PASSAGE,
  contents: TASK_PASSAGE_TASKS,
  href: grimoirePath(THESIS_ID, TASKS_PASSAGE.id),
};

const THESIS_READING_SUMMARY: PassageSummary = {
  list: READING_PASSAGE,
  contents: READING_TASKS,
  href: grimoirePath(THESIS_ID, READING_PASSAGE.id),
};

const THESIS_ENTRY: GrimoireListEntry = {
  quest: {
    id: THESIS_ID,
    name: "Thesis",
    createdAt: CREATED_AT,
    status: "active",
    life: false,
    sharing: { kind: "shared" },
  },
  lastActive: new Date("2026-04-12T08:00:00Z"),
  openTasks: 2,
  passageCount: 2,
  activity: "Today",
  resting: false,
};

const THESIS_FOLIO: GrimoireFolio = {
  id: THESIS_ID,
  passages: [THESIS_TASKS_SUMMARY, THESIS_READING_SUMMARY],
  defaultPassages: [TASKS_PASSAGE.id],
  tallies: undefined,
};

const LIFE_ENTRY: GrimoireListEntry = {
  quest: {
    id: LIFE_ID,
    name: "Life",
    createdAt: CREATED_AT,
    status: "active",
    life: true,
    sharing: { kind: "private" },
  },
  lastActive: new Date("2026-04-12T08:00:00Z"),
  openTasks: 0,
  passageCount: 1,
  activity: "Today",
  resting: false,
};

const meta = preview.meta({
  component: PinnedGrimoireCard,
  parameters: {
    layout: "padded",
  },
  args: {
    onPin: fn(),
    onShow: fn(),
  },
});

export const SinglePassage = meta.story({
  args: {
    entry: THESIS_ENTRY,
    folio: THESIS_FOLIO,
    selected: null,
    shown: [THESIS_TASKS_SUMMARY],
  },
});

export const PairedPassages = meta.story({
  args: {
    entry: THESIS_ENTRY,
    folio: THESIS_FOLIO,
    selected: [TASKS_PASSAGE.id, READING_PASSAGE.id],
    shown: [THESIS_TASKS_SUMMARY, THESIS_READING_SUMMARY],
  },
});

export const LifeGrimoireEmpty = meta.story({
  args: {
    entry: LIFE_ENTRY,
    folio: undefined,
    selected: [],
    shown: [],
  },
});
