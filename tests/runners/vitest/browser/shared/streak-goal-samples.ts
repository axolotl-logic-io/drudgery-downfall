import { sampleGoalId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { habitGoals } from "#tests/shared/habit-goals-test-kit.ts";
import {
  EMPTY_HOME,
  type HomeSample,
  sampleHomeGoal,
  sampleHomeTask,
  sampleRecord,
} from "#tests/shared/home-test-kit.ts";
import { samplePassage, sampleTask } from "#tests/shared/passage-test-kit.ts";
import { PASSAGE_ID } from "@/domain/features/passages/passage.ts";
import { TASK_ID } from "@/domain/features/passages/task.ts";

const STRETCH = "Stretch for ten minutes";
const SKETCH = "Sketch the fox from three angles, ears first, then the tail";
const STREAK_PASSAGE_ID = PASSAGE_ID.parse("a0c7c952-9f82-4640-9584-45e01b0c2513");
const STREAK_PASSAGE = samplePassage({ id: STREAK_PASSAGE_ID, name: null, type: "habit" });
const TASKS_ID = PASSAGE_ID.parse("c4d2e1f0-7a6b-4c5d-8e9f-0a1b2c3d4e5f");
const TASKS_PASSAGE = samplePassage({ id: TASKS_ID, name: null });
const STRETCH_ID = TASK_ID.parse("5d0f43d4-4b0c-4cb5-9d5c-3a8f3e1c0b21");
const SKETCH_ID = TASK_ID.parse("8b2e6f1a-0c4d-4e3b-9a7f-1d2c3b4a5e6f");

const TODAY = "2026-11-24";
const STREAK_GOAL = {
  id: sampleGoalId("6f1c2a8e-3b4d-4e5f-8a9b-0c1d2e3f4a5b"),
  name: "Morning practice",
} as const;

/** One goal with two habits: the first is done today, and the second isn't. */
const STREAK_HOME: HomeSample = {
  ...EMPTY_HOME,
  goals: [sampleHomeGoal({ ...STREAK_GOAL, today: TODAY })],
  tasks: [
    sampleHomeTask({
      goalId: STREAK_GOAL.id,
      id: STRETCH_ID,
      text: STRETCH,
      taskNumber: 1,
      passage: STREAK_PASSAGE,
      createdAt: new Date("2026-11-01T09:00:00Z"),
    }),
    sampleHomeTask({
      goalId: STREAK_GOAL.id,
      id: SKETCH_ID,
      text: SKETCH,
      taskNumber: 2,
      passage: STREAK_PASSAGE,
      createdAt: new Date("2026-11-19T09:00:00Z"),
    }),
  ],
  records: [sampleRecord(STRETCH_ID, "xx.xxxx"), sampleRecord(SKETCH_ID, "x..x..")],
};

const HABIT_GOALS = habitGoals(STREAK_HOME);

const FERN = {
  ...sampleTask({
    id: TASK_ID.parse("c3f7a2d4-6e1b-4a59-8d0c-7b9e2f4a6c81"),
    text: "Repot the fern",
  }),
  taskNumber: 3,
  passage: TASKS_PASSAGE,
  goal: STREAK_GOAL,
} as const;

export {
  FERN,
  HABIT_GOALS,
  SKETCH,
  SKETCH_ID,
  STREAK_GOAL,
  STREAK_HOME,
  STREAK_PASSAGE,
  STREAK_PASSAGE_ID,
  STRETCH,
  STRETCH_ID,
  TASKS_PASSAGE,
  TODAY,
};
