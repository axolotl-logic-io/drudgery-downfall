// A grimoire's overview as the grimoire page reads it: a task passage, Tasks,
// with four open one-off tasks, one checked off and STREAK_GRIMOIRE's two
// recurring tasks, and a second task passage, Phrases, with one task. Both
// passages are pinned, Tasks first. mockGrimoireOverview supplies those
// passages and tasks.
import type { PassageSummary } from "@/components/features/passages/passage-summary.ts";
import {
  PASSAGE_ID,
  type Passage,
} from "@/domain/features/passages/passage.ts";
import { TASK_ID, type Task } from "@/domain/features/passages/task.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";
import { FOX_GRIMOIRE } from "../app/page-fixtures.ts";
import {
  STREAK_GRIMOIRE,
  STREAK_PASSAGE_ID,
} from "../streaks/streak-grimoire-fixtures.ts";
import { mockGrimoirePage } from "./grimoire-page-test-kit.ts";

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

function unnumberedTask(id: string, text: string, isCheckedOff = false): Task {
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
  return {
    ...unnumberedTask(id, text, isCheckedOff),
    taskNumber: lastTaskNumber,
  };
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

const RECURRING_TASKS: readonly Task[] = STREAK_GRIMOIRE.tasks.map(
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

const TASKS_SHOWN: readonly Task[] = [
  ...RECURRING_TASKS,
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

// The passages of an Overview with what they hold, and the passages pinned on
// it.
interface OverviewPassages {
  readonly passages: readonly {
    readonly passage: Passage;
    readonly contents: readonly Task[];
  }[];
  readonly pinned: readonly Passage[];
}

const TASKS_AND_PHRASES: OverviewPassages = {
  passages: [
    { passage: TASKS, contents: TASKS_SHOWN },
    { passage: PHRASES, contents: [PHRASE] },
  ],
  pinned: [TASKS, PHRASES],
};

// Has the grimoire's page open Overview, with Tasks and Phrases, both pinned,
// unless a test gives other passages.
function mockGrimoireOverview(
  { passages, pinned }: OverviewPassages = TASKS_AND_PHRASES,
  grimoire = FOX_GRIMOIRE,
): void {
  mockGrimoirePage(
    {
      kind: "overview",
      folio: {
        passages: passages.map(
          ({ passage, contents }): PassageSummary => ({
            passage,
            contents,
            href: grimoirePath(grimoire.id, passage.id),
          }),
        ),
        pins: pinned.map(({ id }) => ({ id, row: null })),
        tallies: undefined,
      },
      moveGrimoires: [],
    },
    grimoire,
  );
}

export {
  DONE_TASK,
  FIRST_TASK,
  mockGrimoireOverview,
  PHRASE,
  PHRASES,
  TASKS,
  TASKS_AND_PHRASES,
};
