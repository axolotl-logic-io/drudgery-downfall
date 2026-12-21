import { createRef } from "react";
import { fn } from "storybook/test";
import type { useEntry } from "@/client/shared/use-entry.ts";
import type {
  ComingDate,
  DatePassageChoices,
} from "@/shared/contracts/passages/dates.ts";
import type { MoveGrimoire } from "@/shared/contracts/passages/move-choices.ts";
import type { Passage } from "@/shared/contracts/passages/passage.ts";
import type { Task } from "@/shared/contracts/passages/task.ts";
import type { StreakTaskPassages } from "@/shared/contracts/streaks/streak-task-passages.ts";
import { GRIMOIRE_ID } from "@/shared/domain/ids.ts";
import { PASSAGE_ID } from "@/shared/domain/passages/passage.ts";
import { TASK_ID } from "@/shared/domain/passages/task.ts";

// Shared passage data for the stories of a passage's parts: its rows, its
// search, and its dialogs.

const TODAY = "2026-04-12";
const CREATED_AT = new Date("2026-04-01T14:00:00Z");

const THESIS_ID = GRIMOIRE_ID.parse("00000000-0000-4000-8000-000000000801");
const LIFE_ID = GRIMOIRE_ID.parse("00000000-0000-4000-8000-000000000802");

const TASKS: Passage = {
  id: PASSAGE_ID.parse("00000000-0000-4000-8000-000000000811"),
  name: "Tasks",
  type: "task",
  position: 0,
  version: 4,
};

const DEADLINES: Passage = {
  id: PASSAGE_ID.parse("00000000-0000-4000-8000-000000000812"),
  name: "Deadlines",
  type: "date",
  position: 1,
  version: 2,
};

const INBOX: Passage = {
  id: PASSAGE_ID.parse("00000000-0000-4000-8000-000000000813"),
  name: "Inbox",
  type: "task",
  position: 0,
  version: 1,
};

const OPEN_TASK: Task = {
  id: TASK_ID.parse("00000000-0000-4000-8000-000000000821"),
  text: "Tighten the opening argument in section two",
  taskNumber: 1,
  checkedOff: false,
  recurring: false,
  cadence: "daily",
  day: null,
  createdAt: CREATED_AT,
};

const RECURRING_TASK: Task = {
  id: TASK_ID.parse("00000000-0000-4000-8000-000000000822"),
  text: "Write 300 words before noon",
  taskNumber: 2,
  checkedOff: false,
  recurring: true,
  cadence: "daily",
  day: null,
  createdAt: CREATED_AT,
};

const DONE_TASK: Task = {
  id: TASK_ID.parse("00000000-0000-4000-8000-000000000823"),
  text: "Send weekly progress note to adviser",
  taskNumber: 3,
  checkedOff: true,
  recurring: true,
  cadence: "weekly",
  day: null,
  createdAt: CREATED_AT,
};

const TASK_PASSAGE_TASKS: readonly Task[] = [
  OPEN_TASK,
  RECURRING_TASK,
  DONE_TASK,
];

const COMING_DATE: Task = {
  id: TASK_ID.parse("00000000-0000-4000-8000-000000000831"),
  text: "Submit chapter two draft to committee",
  taskNumber: null,
  checkedOff: false,
  recurring: false,
  cadence: "daily",
  day: "2026-04-15",
  createdAt: CREATED_AT,
};

const PAST_DATE: Task = {
  id: TASK_ID.parse("00000000-0000-4000-8000-000000000832"),
  text: "Prospectus signed by chair",
  taskNumber: null,
  checkedOff: false,
  recurring: false,
  cadence: "daily",
  day: "2026-04-04",
  createdAt: CREATED_AT,
};

const DATE_TASKS: readonly Task[] = [COMING_DATE, PAST_DATE];

const MOVE_GRIMOIRES: readonly MoveGrimoire[] = [
  {
    id: THESIS_ID,
    name: "Thesis",
    active: true,
    sharing: { kind: "private" },
    nextTaskNumber: 4,
    today: TODAY,
    passages: [TASKS, DEADLINES],
  },
  {
    id: LIFE_ID,
    name: "Life",
    active: true,
    sharing: { kind: "private" },
    nextTaskNumber: 1,
    today: TODAY,
    passages: [INBOX],
  },
];

const DATE_PASSAGES: DatePassageChoices = {
  choices: [
    {
      questId: THESIS_ID,
      grimoireName: "Thesis",
      id: DEADLINES.id,
      name: DEADLINES.name,
      today: TODAY,
    },
  ],
  defaultPassage: DEADLINES.id,
};

const COMING_DATES: readonly ComingDate[] = [
  {
    id: COMING_DATE.id,
    listId: DEADLINES.id,
    text: COMING_DATE.text,
    day: "2026-04-15",
    today: TODAY,
    quest: { id: THESIS_ID, name: "Thesis" },
  },
];

const STREAK_PASSAGES: StreakTaskPassages = {
  choices: [
    {
      questId: THESIS_ID,
      grimoireName: "Thesis",
      id: TASKS.id,
      name: TASKS.name,
    },
    { questId: LIFE_ID, grimoireName: "Life", id: INBOX.id, name: INBOX.name },
  ],
  defaults: { daily: TASKS.id },
};

// An add field's state, as useEntry gives it, holding text.
function entryWith(
  text: string,
  problem?: string,
): ReturnType<typeof useEntry> {
  return {
    text,
    problem,
    inputRef: createRef<HTMLInputElement>(),
    change: fn(),
    submit: fn((): Promise<void> => Promise.resolve()),
    clear: fn(),
  };
}

export {
  COMING_DATE,
  COMING_DATES,
  DATE_PASSAGES,
  DATE_TASKS,
  DEADLINES,
  DONE_TASK,
  entryWith,
  MOVE_GRIMOIRES,
  OPEN_TASK,
  PAST_DATE,
  RECURRING_TASK,
  STREAK_PASSAGES,
  TASK_PASSAGE_TASKS,
  TASKS,
  THESIS_ID,
  TODAY,
};
