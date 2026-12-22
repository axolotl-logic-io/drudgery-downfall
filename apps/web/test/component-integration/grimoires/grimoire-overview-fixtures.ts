// A quest's overview as the quest page reads it: a task list, Tasks, with
// four open one-off tasks, one checked off and STREAK_QUEST's two recurring
// tasks, and a second task list, Phrases, with one task. Both lists are
// pinned, Tasks first. mockQuestOverview supplies those scrolls and items.
import { vi } from "vitest";
import { PASSAGE_ID, type Passage } from "@/domain/passages/passage.ts";
import { TASK_ID, type Task } from "@/domain/passages/task.ts";
import {
  type PinnablePassage,
  readPassages,
} from "@/server/db/features/passages/passage-reads.ts";
import { readGrimoireTasks } from "@/server/db/features/passages/task-reads.ts";
import {
  STREAK_GRIMOIRE,
  STREAK_PASSAGE_ID,
} from "../streaks/streak-grimoire-fixtures.ts";

const TASKS: Passage = {
  id: STREAK_PASSAGE_ID,
  position: 0,
  name: "Tasks",
  type: "task",
  version: 0,
};

const PHRASES: Passage = {
  id: PASSAGE_ID.parse("c4d2e1f0-7a6b-4c5d-8e9f-0a1b2c3d4e5f"),
  position: 1,
  name: "Phrases",
  type: "task",
  version: 0,
};

const ADDED = new Date("2026-11-20T09:00:00Z");
// The one-off tasks' numbers count on from the recurring tasks'.
let lastTaskNumber: number = STREAK_GRIMOIRE.tasks.length;

function item(id: string, text: string, isCheckedOff = false): Task {
  return {
    id: TASK_ID.parse(id),
    text,
    taskNumber: null,
    checkedOff: isCheckedOff,
    recurring: false,
    cadence: "daily",
    createdAt: ADDED,
  };
}

function task(id: string, text: string, isCheckedOff = false): Task {
  lastTaskNumber += 1;
  return { ...item(id, text, isCheckedOff), taskNumber: lastTaskNumber };
}

const FIRST_TASK = task(
  "e3a1c8b0-5d1f-4a5e-9c2b-1f0e2d3c4b51",
  "Book the conversation class",
);
const SECOND_TASK = task(
  "e3a1c8b0-5d1f-4a5e-9c2b-1f0e2d3c4b52",
  "Write a postcard to Lucía about the market, the rain and the long bus ride home",
);
const THIRD_TASK = task(
  "e3a1c8b0-5d1f-4a5e-9c2b-1f0e2d3c4b53",
  "Learn the subjunctive",
);
const FOURTH_TASK = task(
  "e3a1c8b0-5d1f-4a5e-9c2b-1f0e2d3c4b54",
  "Watch a film without subtitles",
);
const DONE_TASK = task(
  "e3a1c8b0-5d1f-4a5e-9c2b-1f0e2d3c4b55",
  "Buy a dictionary",
  true,
);

const RECURRING_ITEMS: readonly Task[] = STREAK_GRIMOIRE.tasks.map(
  ({ id, text, number, done, cadence, createdAt }) => ({
    id,
    text,
    taskNumber: number,
    checkedOff: done,
    recurring: true,
    cadence,
    createdAt,
  }),
);

const TASK_ITEMS: readonly Task[] = [
  ...RECURRING_ITEMS,
  FIRST_TASK,
  SECOND_TASK,
  THIRD_TASK,
  FOURTH_TASK,
  DONE_TASK,
];

const PHRASE = task(
  "f1e2d3c4-b5a6-4978-8a1b-2c3d4e5f6a7b",
  "¿Me pones un café con leche?",
);

const PINNED_TASKS: PinnablePassage = {
  ...TASKS,
  pin: { position: 0, row: null },
};
const PINNED_PHRASES: PinnablePassage = {
  ...PHRASES,
  pin: { position: 1, row: null },
};
const OVERVIEW_TASKS: readonly (readonly [Passage["id"], Task[]])[] = [
  [TASKS.id, [...TASK_ITEMS]],
  [PHRASES.id, [PHRASE]],
];

// Has the quest's Overview hold Tasks and Phrases, both pinned.
function mockGrimoireOverview(): void {
  vi.mocked(readPassages).mockResolvedValue([PINNED_TASKS, PINNED_PHRASES]);
  vi.mocked(readGrimoireTasks).mockResolvedValue(new Map(OVERVIEW_TASKS));
}

export {
  DONE_TASK,
  FIRST_TASK,
  mockGrimoireOverview,
  OVERVIEW_TASKS,
  PHRASE,
  PHRASES,
  PINNED_PHRASES,
  PINNED_TASKS,
  TASKS,
};
