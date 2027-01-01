import { samplePassage, sampleTask } from "#tests/shared/passage-test-kit.ts";
import { LABEL_ID, type Label } from "@/domain/features/passages/label.ts";
import type { MoveGoal } from "@/domain/features/passages/move-choices.ts";
import { PASSAGE_ID, type Passage } from "@/domain/features/passages/passage.ts";
import { TASK_ID, type Task } from "@/domain/features/passages/task.ts";
import type { StreakTaskPassages } from "@/domain/features/streaks/streak-task-passages.ts";
import { GOAL_ID } from "@/domain/shared/ids.ts";

const TODAY = "2026-04-12";

const THESIS_ID = GOAL_ID.parse("00000000-0000-4000-8000-000000000801");
const LIFE_ID = GOAL_ID.parse("00000000-0000-4000-8000-000000000802");

const SECTION_TWO: Label = {
  id: LABEL_ID.parse("00000000-0000-4000-8000-000000000841"),
  name: "Section two",
  position: 0,
};

const TASKS: Passage = samplePassage({
  id: PASSAGE_ID.parse("00000000-0000-4000-8000-000000000811"),
  name: null,
});

const HABITS: Passage = samplePassage({
  id: PASSAGE_ID.parse("00000000-0000-4000-8000-000000000814"),
  name: null,
  type: "habit",
});

const TALLIES: Passage = samplePassage({
  id: PASSAGE_ID.parse("00000000-0000-4000-8000-000000000812"),
  name: null,
  type: "tally",
});

const LIFE_HABITS: Passage = samplePassage({
  id: PASSAGE_ID.parse("00000000-0000-4000-8000-000000000813"),
  name: null,
  type: "habit",
});

const OPEN_TASK: Task = sampleTask({
  id: TASK_ID.parse("00000000-0000-4000-8000-000000000821"),
  text: "Tighten the opening argument in section two",
  taskNumber: 1,
});

const RECURRING_TASK: Task = sampleTask({
  id: TASK_ID.parse("00000000-0000-4000-8000-000000000822"),
  text: "Write 300 words before noon",
  taskNumber: 2,
  recurring: true,
});

const DONE_TASK: Task = sampleTask({
  id: TASK_ID.parse("00000000-0000-4000-8000-000000000823"),
  text: "Send weekly progress note to adviser",
  taskNumber: 3,
  checkedOff: true,
});

const LABELLED_TASK: Task = sampleTask({
  id: TASK_ID.parse("00000000-0000-4000-8000-000000000824"),
  text: "Check the quotation on page 48",
  taskNumber: 4,
  label: SECTION_TWO,
});

const TASK_PASSAGE_TASKS: readonly Task[] = [OPEN_TASK, LABELLED_TASK, DONE_TASK];

const MOVE_GOALS: readonly MoveGoal[] = [
  {
    id: THESIS_ID,
    name: "Thesis",
    active: true,
    sharing: { kind: "private" },
    nextTaskNumber: 5,
    passages: [HABITS, TASKS, TALLIES],
    labels: [SECTION_TWO],
  },
  {
    id: LIFE_ID,
    name: "Life",
    active: true,
    sharing: { kind: "private" },
    nextTaskNumber: 1,
    passages: [LIFE_HABITS],
    labels: [],
  },
];

const STREAK_PASSAGES: StreakTaskPassages = {
  choices: [
    {
      goalId: THESIS_ID,
      goalName: "Thesis",
      id: HABITS.id,
    },
    {
      goalId: LIFE_ID,
      goalName: "Life",
      id: LIFE_HABITS.id,
    },
  ],
  defaultId: HABITS.id,
};

export {
  DONE_TASK,
  HABITS,
  LABELLED_TASK,
  LIFE_HABITS,
  LIFE_ID,
  MOVE_GOALS,
  OPEN_TASK,
  RECURRING_TASK,
  SECTION_TWO,
  STREAK_PASSAGES,
  TALLIES,
  TASK_PASSAGE_TASKS,
  TASKS,
  THESIS_ID,
  TODAY,
};
